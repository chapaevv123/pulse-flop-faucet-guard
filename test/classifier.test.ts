import test from 'node:test';
import assert from 'node:assert/strict';
import { classifyResponse, type Observation } from '../src/classifier.js';

const busy = (queue?: unknown): Observation => ({
  httpStatus: 503, body: { reason: 'faucet_busy', action: 'retry_later',
    ...(queue === undefined ? {} : { queue }), error: 'synthetic private text' },
  headers: { 'Retry-After': '22', 'CF-Ray': '0123456789abcdef-ABC' }
});

test('503 with explicit busy queue is a reviewed same-nonce edge refusal', () => {
  const result = classifyResponse(busy('busy'));
  assert.equal(result.code, 'EDGE_BUSY_REFUSAL');
  assert.equal(result.admission, 'EDGE_REFUSED');
  assert.equal(result.nonceDisposition, 'SAME_NONCE_ONLY_AFTER_REVIEW');
  assert.equal(result.retryAfterSeconds, 22);
  assert.equal(result.rayId, '0123456789abcdef-ABC');
  assert.equal(JSON.stringify(result).includes('synthetic private text'), false);
});

test('503 without queue cannot establish pre-origin refusal', () => {
  const result = classifyResponse(busy());
  assert.equal(result.code, 'BUSY_QUEUE_NOT_RECORDED');
  assert.equal(result.queueEvidence, 'MISSING');
  assert.equal(result.nonceDisposition, 'MAY_BE_CONSUMED_REVIEW');
});

test('unknown and invalid queue values do not become edge proof', () => {
  assert.equal(classifyResponse(busy('queued')).code, 'BUSY_QUEUE_NOT_PROVEN');
  assert.equal(classifyResponse(busy(42)).queueEvidence, 'INVALID');
  assert.equal(classifyResponse({ ...busy('busy'), body: {
    reason: 'faucet_busy', action: 'other', queue: 'busy' } }).code,
    'BUSY_QUEUE_NOT_PROVEN');
});

test('busy with transfer fields or other reason fails closed', () => {
  assert.equal(classifyResponse({ httpStatus:503, body:{
    reason:'faucet_busy', queue:'busy', action:'retry_later', receipt:'secret'
  }}).code, 'BUSY_FIELDS_CONTRADICTORY');
  assert.equal(classifyResponse({ httpStatus:503, body:{ reason:'signing_held' } }).code,
    'HTTP_503_OTHER_REFUSAL');
  assert.equal(classifyResponse({ httpStatus:503, body:{} }).code,
    'HTTP_503_UNCLASSIFIED');
});

test('202 requires a valid receipt but exports only its presence', () => {
  const receipt = '0x' + 'a'.repeat(32);
  const valid = classifyResponse({ httpStatus:202, body:{status:'pending',success:false,receipt} });
  assert.equal(valid.admission, 'PENDING');
  assert.equal(valid.receiptPresent, true);
  assert.equal(valid.spendable, false);
  assert.equal(JSON.stringify(valid).includes(receipt), false);
  assert.equal(classifyResponse({ httpStatus:202, body:{status:'pending',success:false} }).code,
    'PENDING_RECEIPT_MISSING_OR_INVALID');
  assert.equal(classifyResponse({ httpStatus:202, body:{status:'pending',success:true,receipt} }).code,
    'PENDING_FIELDS_CONTRADICTORY');
  assert.equal(classifyResponse({ httpStatus:202, body:{status:'pending',success:false,receipt,
    txHash:'0x'+'b'.repeat(64)} }).code, 'PENDING_TRANSFER_FIELDS_CONTRADICTORY');
});

test('200 included and finalized are server reports, never independent finality', () => {
  const txHash = '0x' + 'b'.repeat(64);
  for (const status of ['included','finalized']) {
    const result = classifyResponse({ httpStatus:200, body:{success:true,status,txHash,amount:10} });
    assert.equal(result.admission,'TRANSFER_REPORTED');
    assert.equal(result.serverFinality,status.toUpperCase());
    assert.equal(result.independentlyFinalized,false);
    assert.equal(result.spendable,false);
    assert.equal(JSON.stringify(result).includes(txHash),false);
  }
  assert.equal(classifyResponse({httpStatus:200,body:{success:true,status:'finalized',
    txHash,amount:'10'}}).code,'TRANSFER_FIELDS_MISSING_OR_CONTRADICTORY');
  assert.equal(classifyResponse({httpStatus:200,body:{success:true,status:'finalized',
    txHash,amount:10,receipt:'secret'}}).code,'TRANSFER_FIELDS_MISSING_OR_CONTRADICTORY');
  assert.equal(classifyResponse({route:'status',httpStatus:200,body:{success:true,
    status:'included',txHash,amount:10,receipt:'secret'}}).admission,'TRANSFER_REPORTED');
});

test('transport loss, malformed JSON and unexpected types stay unknown', () => {
  assert.equal(classifyResponse({transportError:'synthetic secret'}).code,
    'TRANSPORT_OUTCOME_UNKNOWN');
  assert.equal(classifyResponse({httpStatus:503,transportError:'lost'}).code,
    'CONTRADICTORY_TRANSPORT_AND_HTTP');
  assert.equal(classifyResponse({httpStatus:'503',body:{}}).code,
    'HTTP_STATUS_MISSING_OR_INVALID');
  assert.equal(classifyResponse({httpStatus:600,body:{}}).code,
    'HTTP_STATUS_MISSING_OR_INVALID');
  assert.equal(classifyResponse({httpStatus:503,rawBody:'{broken'}).code,'MALFORMED_JSON');
  assert.equal(classifyResponse({httpStatus:503,rawBody:42}).code,'BODY_SIZE_OR_TYPE_INVALID');
  assert.equal(classifyResponse({httpStatus:503,rawBody:'x'.repeat(65_537)}).code,
    'BODY_SIZE_OR_TYPE_INVALID');
  assert.equal(classifyResponse({httpStatus:503,body:[]}).code,'BODY_NOT_OBJECT');
  assert.equal(classifyResponse({httpStatus:503,body:{},rawBody:'{}'}).code,
    'MULTIPLE_BODY_SOURCES');
  assert.equal(classifyResponse({httpStatus:503,body:{},route:'other'}).code,'ROUTE_INVALID');
});

test('429 uses conservative Retry-After and does not grant a new nonce', () => {
  const result = classifyResponse({httpStatus:429,body:{reason:'ip_cooldown',
    action:'retry_later',retryAfterSeconds:20},headers:{'rEtRy-AfTeR':'30'}});
  assert.equal(result.code,'RATE_LIMITED');
  assert.equal(result.retryAfterSeconds,30);
  assert.deepEqual(result.warnings,['RETRY_AFTER_VALUES_DIFFER_USE_LONGER']);
  assert.equal(result.nonceDisposition,'RETAIN_RATE_LIMIT');
  assert.equal(classifyResponse({httpStatus:429,body:{success:true}}).code,
    'RATE_LIMIT_FIELDS_CONTRADICTORY');
  assert.equal(classifyResponse({httpStatus:429,body:{},headers:{'Retry-After':'Wed, 01 Jan 2030'}})
    .retryAfterSeconds,null);
});

test('status GET failure does not revoke an accepted receipt', () => {
  const result=classifyResponse({route:'status',httpStatus:503,
    body:{reason:'faucet_busy',queue:'busy',action:'retry_later'}});
  assert.equal(result.code,'RECEIPT_STATUS_UNAVAILABLE');
  assert.equal(result.admission,'UNKNOWN');
});

test('other HTTP outcomes remain conservative and unsafe text is never copied', () => {
  assert.equal(classifyResponse({httpStatus:502,body:{reason:'transfer_failed'}}).code,
    'TRANSFER_FAILED_REPORTED');
  assert.equal(classifyResponse({httpStatus:418,body:{reason:'secretthing',
    action:'secretthing',details:{password:'private'},error:'private'}}).code,
    'HTTP_OUTCOME_UNCLASSIFIED');
  const result=classifyResponse({httpStatus:503,rawBody:JSON.stringify({
    reason:'faucet_busy',error:'private',queue:'busy',action:'retry_later',
    details:{receipt:'private'},nextSteps:['private']}),headers:{'CF-Ray':'private'}});
  assert.equal(result.rayId,null);
  assert.equal(result.reason,'faucet_busy');
  assert.equal(JSON.stringify(result).includes('private'),false);
});

test('no fetch occurs even if a local mock rejects all network access', () => {
  const before=globalThis.fetch;
  let calls=0;
  globalThis.fetch=async()=>{calls++;throw new Error('network disabled');};
  try { assert.equal(classifyResponse(busy('busy')).code,'EDGE_BUSY_REFUSAL'); }
  finally { globalThis.fetch=before; }
  assert.equal(calls,0);
});

test('503 busy with transfer status and amount is unknown', () => {
  const result=classifyResponse({httpStatus:503,body:{success:false,reason:'faucet_busy',
    action:'retry_later',queue:'busy',status:'finalized',amount:10}});
  assert.equal(result.admission,'UNKNOWN');
  assert.equal(result.nonceDisposition,'RETAIN_UNKNOWN');
});

test('invalid success types never establish a refusal or transfer', () => {
  for(const httpStatus of [202,200,503,429,502]) {
    const result=classifyResponse({httpStatus,body:{success:'true',reason:'faucet_busy',
      action:'retry_later',queue:'busy'}});
    assert.equal(result.admission,'UNKNOWN');
    assert.equal(result.nonceDisposition,'RETAIN_UNKNOWN');
  }
});

test('duplicate case-insensitive Retry-After uses the longest interval', () => {
  const result=classifyResponse({httpStatus:503,body:{success:false,reason:'faucet_busy',
    action:'retry_later',queue:'busy'},headers:{'Retry-After':'1','retry-after':'3600'}});
  assert.equal(result.retryAfterSeconds,3600);
  assert.ok(result.warnings.length>0);
});

test('unsupported Retry-After stays unknown even with a shorter body value', () => {
  for(const value of ['Wed, 01 Jan 2030 00:00:00 GMT','nonsense',{},['1','3600']]) {
    const result=classifyResponse({httpStatus:503,body:{success:false,
      reason:'faucet_busy',action:'retry_later',queue:'busy',retryAfterSeconds:1},
      headers:{'Retry-After':value}});
    assert.equal(result.retryAfterSeconds,null);
    assert.ok(result.warnings.length>0);
  }
});

test('HTTP 200 requires a scalar included or finalized status', () => {
  const result=classifyResponse({httpStatus:200,body:{success:true,
    status:['finalized'],txHash:'0x'+'b'.repeat(64),amount:10}});
  assert.equal(result.admission,'UNKNOWN');
  assert.equal(result.nonceDisposition,'RETAIN_UNKNOWN');
});

test('502 transfer_failed with transfer evidence is contradictory', () => {
  const result=classifyResponse({httpStatus:502,body:{success:true,
    reason:'transfer_failed',txHash:'0x'+'b'.repeat(64),amount:10}});
  assert.equal(result.admission,'UNKNOWN');
  assert.equal(result.nonceDisposition,'RETAIN_UNKNOWN');
});

test('success responses reject refusal fields; error responses reject transfer fields', () => {
  const receipt='0x'+'a'.repeat(32);
  const txHash='0x'+'b'.repeat(64);
  assert.equal(classifyResponse({httpStatus:202,body:{success:false,status:'pending',receipt,
    reason:'transfer_failed'}}).admission,'UNKNOWN');
  assert.equal(classifyResponse({httpStatus:200,body:{success:true,status:'finalized',txHash,
    amount:10,queue:'busy'}}).admission,'UNKNOWN');
  assert.equal(classifyResponse({httpStatus:429,body:{success:false,reason:'ip_cooldown',
    status:'finalized',amount:10}}).admission,'UNKNOWN');
});

test('raw JSON duplicate critical keys cannot prove edge busy', () => {
  for (const rawBody of [
    '{"success":true,"success":false,"reason":"faucet_busy","action":"retry_later","queue":"busy"}',
    '{"success":false,"reason":"other","reason":"faucet_busy","action":"retry_later","queue":"busy"}',
    '{"success":false,"reason":"faucet_busy","action":"retry_later","queue":"other","\\u0071ueue":"busy"}'
  ]) {
    const result=classifyResponse({httpStatus:503,rawBody});
    assert.equal(result.admission,'UNKNOWN');
    assert.equal(result.nonceDisposition,'RETAIN_UNKNOWN');
  }
  assert.equal(classifyResponse({httpStatus:503,
    rawBody:'{"success":false,"reason":"faucet_busy","action":"retry_later","queue":"busy"}'
  }).admission,'EDGE_REFUSED');
  assert.equal(classifyResponse({httpStatus:503,
    rawBody:'{"success":false,"reason":"faucet_busy","action":"retry_later","queue":"busy","details":{"x":{"note":"{,}"},"y":{"note":"{,}"}}}'
  }).admission,'EDGE_REFUSED');
});
