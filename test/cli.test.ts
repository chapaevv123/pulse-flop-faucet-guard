import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';

test('CLI reads a Windows-compatible path with spaces and never prints secrets', () => {
  const dir=mkdtempSync(join(tmpdir(),'faucet guard '));
  try {
    const file=join(dir,'synthetic input.json');
    const secret='private-signature-receipt-password-address-path';
    writeFileSync(file,JSON.stringify({observations:[{
      httpStatus:503,body:{reason:'faucet_busy',action:'retry_later',
        error:secret,details:{signature:secret},nonce:secret},
      headers:{'Retry-After':'22','CF-Ray':'0123456789abcdef-ABC'}
    }]}));
    const cli=join(process.cwd(),'dist','src','cli.js');
    const markdown=spawnSync(process.execPath,[cli,file,'--markdown'],{encoding:'utf8'});
    assert.equal(markdown.status,0,markdown.stderr);
    assert.match(markdown.stdout,/BUSY_QUEUE_NOT_RECORDED/);
    assert.equal(markdown.stdout.includes(secret),false);
    assert.equal(markdown.stdout.includes(file),false);
    const json=spawnSync(process.execPath,[cli,file],{encoding:'utf8'});
    assert.equal(json.status,0,json.stderr);
    assert.equal(JSON.parse(json.stdout).observations[0].queueEvidence,'MISSING');
    assert.equal(json.stdout.includes(secret),false);
  } finally { rmSync(dir,{recursive:true,force:true}); }
});

test('CLI rejects invalid input and forbidden transitions with fixed errors', () => {
  const dir=mkdtempSync(join(tmpdir(),'faucet guard '));
  try {
    const cli=join(process.cwd(),'dist','src','cli.js');
    const bad=join(dir,'bad.json');
    writeFileSync(bad,'{"password":"private"}');
    const invalid=spawnSync(process.execPath,[cli,bad],{encoding:'utf8'});
    assert.equal(invalid.status,2);
    assert.equal(invalid.stderr,'INPUT_INVALID_OR_UNREADABLE\n');
    const sequence=join(dir,'sequence.json');
    writeFileSync(sequence,JSON.stringify({observations:[
      {httpStatus:200,body:{status:'finalized',success:true,
        txHash:'0x'+'b'.repeat(64),amount:10}},
      {httpStatus:503,body:{reason:'faucet_busy'}}
    ]}));
    const forbidden=spawnSync(process.execPath,[cli,sequence],{encoding:'utf8'});
    assert.equal(forbidden.status,3);
    assert.equal(forbidden.stderr,'FORBIDDEN_TERMINAL_REVERSAL\n');
  } finally { rmSync(dir,{recursive:true,force:true}); }
});

test('CLI and shared web parser agree; ambiguous outer JSON is rejected', () => {
  const dir = mkdtempSync(join(tmpdir(), 'faucet guard '));
  try {
    const cli = join(process.cwd(), 'dist', 'src', 'cli.js');
    const file = join(dir, 'sequence.json');
    const source = '[{"httpStatus":503,"rawBody":"{\\"reason\\":\\"faucet_busy\\",\\"action\\":\\"retry_later\\",\\"queue\\":\\"busy\\"}"}]';
    writeFileSync(file, source);
    const output = spawnSync(process.execPath, [cli, file], { encoding: 'utf8' });
    assert.equal(output.status, 0, output.stderr);
    assert.equal(JSON.parse(output.stdout).observations[0].code, 'EDGE_BUSY_REFUSAL');
    writeFileSync(file, '[{"httpStatus":503,"httpStatus":200,"body":{}}]');
    const duplicate = spawnSync(process.execPath, [cli, file], { encoding: 'utf8' });
    assert.equal(duplicate.status, 2);
    assert.equal(duplicate.stderr, 'INPUT_INVALID_OR_UNREADABLE\n');
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
