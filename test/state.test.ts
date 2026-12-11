import test from 'node:test';
import assert from 'node:assert/strict';
import { classifyResponse } from '../src/classifier.js';
import { advance, initialState } from '../src/state.js';

const classify = (httpStatus: number, body: object) => classifyResponse({httpStatus,body});
const receipt='0x'+'a'.repeat(32);
const txHash='0x'+'b'.repeat(64);

test('pending survives status failure and unknown transport outcome', () => {
  const pending=advance(initialState(),classify(202,{status:'pending',success:false,receipt}));
  assert.equal(pending.stage,'PENDING');
  const statusFailure=advance(pending,classifyResponse({route:'status',httpStatus:503,body:{}}));
  assert.equal(statusFailure.stage,'PENDING');
  assert.equal(advance(statusFailure,classifyResponse({transportError:'lost'})).stage,'PENDING');
  assert.equal(statusFailure.nonceLocked,true);
  assert.equal(statusFailure.spendable,false);
});

test('refusal, rate limit, unknown and later pending are distinct transitions', () => {
  const refused=advance(initialState(),classify(503,{reason:'faucet_busy'}));
  assert.equal(refused.stage,'REFUSED');
  assert.equal(refused.unresolvedHistory,true);
  assert.equal(advance(refused,classify(429,{})).stage,'UNKNOWN');
  assert.equal(advance(initialState(),classifyResponse({transportError:'lost'})).stage,'UNKNOWN');
  assert.equal(advance(refused,classify(202,{status:'pending',success:false,receipt})).stage,'PENDING');
});

test('server reported finalized transfer never becomes spendable', () => {
  const pending=advance(initialState(),classify(202,{status:'pending',success:false,receipt}));
  const reported=advance(pending,classify(200,{status:'finalized',success:true,txHash,amount:10}));
  assert.equal(reported.stage,'TRANSFER_REPORTED');
  assert.equal(reported.independentFinality,'NOT_VERIFIED');
  assert.equal(reported.spendable,false);
  assert.equal(advance(reported,classify(200,{status:'included',success:true,txHash,amount:10})).stage,
    'TRANSFER_REPORTED');
});

test('terminal reversal and pending-to-pre-origin are forbidden', () => {
  const reported=advance(initialState(),classify(200,{status:'included',success:true,txHash,amount:10}));
  assert.throws(()=>advance(reported,classify(503,{reason:'faucet_busy'})),
    /FORBIDDEN_TERMINAL_REVERSAL/);
  const pending=advance(initialState(),classify(202,{status:'pending',success:false,receipt}));
  assert.throws(()=>advance(pending,classify(503,{reason:'faucet_busy',
    queue:'busy',action:'retry_later'})),/FORBIDDEN_PENDING_TO_PRE_ORIGIN/);
});

test('unknown transport history survives a later edge busy refusal', () => {
  for(const observation of [{transportError:'lost'},
    {route:'status',httpStatus:503,body:{}},
    {route:'unsupported',httpStatus:503,body:{}}]) {
    const unknown=advance(initialState(),classifyResponse(observation));
    const next=advance(unknown,classify(503,{success:false,reason:'faucet_busy',
      action:'retry_later',queue:'busy'}));
    assert.equal(next.stage,'UNKNOWN');
    assert.equal((next as unknown as Record<string,unknown>).unresolvedHistory,true);
    assert.equal(next.nonceLocked,true);
  }
});

test('status API outage after transfer report retains report and marks check unknown', () => {
  const reported=advance(initialState(),classify(200,{status:'finalized',success:true,
    txHash,amount:10}));
  const outage=advance(reported,classifyResponse({route:'status',httpStatus:503,body:{}}));
  assert.equal(outage.stage,'TRANSFER_REPORTED');
  assert.equal(outage.transferEverReported,true);
  assert.equal((outage as unknown as Record<string,unknown>).lastCheckUnknown,true);
  assert.equal(outage.spendable,false);
  assert.throws(()=>advance(outage,classify(503,{reason:'faucet_busy'})),
    /FORBIDDEN_TERMINAL_REVERSAL/);
  assert.throws(()=>advance(outage,classifyResponse({route:'status',httpStatus:502,
    body:{reason:'transfer_failed'}})),/FORBIDDEN_TERMINAL_REVERSAL/);
});

test('unproven origin and transfer failure remain unresolved after later edge busy', () => {
  for (const first of [
    classify(503,{reason:'faucet_busy',action:'retry_later'}),
    classify(502,{reason:'transfer_failed'})
  ]) {
    const prior=advance(initialState(),first);
    const next=advance(prior,classify(503,{reason:'faucet_busy',
      action:'retry_later',queue:'busy'}));
    assert.equal(next.stage,'UNKNOWN');
    assert.equal(next.unresolvedHistory,true);
    assert.equal(next.nonceLocked,true);
    assert.equal(next.spendable,false);
  }
});

test('pending receipt survives 429 status read with unknown check marker', () => {
  const pending=advance(initialState(),classify(202,{status:'pending',success:false,receipt}));
  const limited=advance(pending,classifyResponse({route:'status',httpStatus:429,
    body:{success:false,reason:'ip_cooldown',action:'retry_later'}}));
  assert.equal(limited.stage,'PENDING');
  assert.equal(limited.lastCheckUnknown,true);
  assert.equal(limited.nonceLocked,true);
  assert.equal(limited.spendable,false);
});
