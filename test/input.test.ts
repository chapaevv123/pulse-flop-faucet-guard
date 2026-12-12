import test from 'node:test';
import assert from 'node:assert/strict';
import { parseObservations, parseStrictJson } from '../src/input.js';
import { analyze } from '../src/report.js';

test('outer duplicate keys, escaped keys, and nested keys are rejected before JSON.parse loses them', () => {
  for (const raw of [
    '[{"httpStatus":503,"httpStatus":200,"body":{}}]',
    '[{"body":{"queue":"busy","q\\u0075eue":"other"}}]',
    '{"observations":[],"observations":[]}'
  ]) assert.throws(() => parseObservations(raw), /DUPLICATE_JSON_KEY/);
});
test('depth, byte, shape and malformed input limits', () => {
  assert.throws(() => parseStrictJson('['.repeat(65) + '0' + ']'.repeat(65)), /JSON_DEPTH_LIMIT/);
  assert.throws(() => parseStrictJson(' '.repeat(1_048_577)), /INPUT_LIMIT/);
  assert.throws(() => parseObservations('{oops'), SyntaxError);
  assert.throws(() => parseObservations('[]'), /INPUT_SHAPE/);
  const deep = '['.repeat(65) + '0' + ']'.repeat(65);
  assert.equal(analyze([{ httpStatus: 503, rawBody: deep }]).observations[0]?.code, 'JSON_DEPTH_LIMIT');
});
test('strict input preserves supported classification and fixed safety state', () => {
  const rows = parseObservations('[{"httpStatus":503,"rawBody":"{\\"reason\\":\\"faucet_busy\\",\\"action\\":\\"retry_later\\",\\"queue\\":\\"busy\\"}"}]');
  const result = analyze(rows);
  assert.equal(result.observations[0]?.code, 'EDGE_BUSY_REFUSAL');
  assert.equal(result.state.nonceLocked, true);
  assert.equal(result.state.spendable, false);
  assert.equal(result.state.independentFinality, 'NOT_VERIFIED');
});
