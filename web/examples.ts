import type { Observation } from '../src/classifier.js';

const receipt = `0x${'a'.repeat(32)}`;
const txHash = `0x${'b'.repeat(64)}`;
export const examples: Record<string, Observation[]> = {
  '503 queue busy': [{ route: 'claim', httpStatus: 503, rawBody: '{"reason":"faucet_busy","action":"retry_later","queue":"busy"}', headers: { 'Retry-After': '30' } }],
  '503 queue missing': [{ route: 'claim', httpStatus: 503, rawBody: '{"reason":"faucet_busy","action":"retry_later"}' }],
  '429 rate limited': [{ route: 'claim', httpStatus: 429, rawBody: '{"reason":"ip_cooldown","action":"retry_later"}', headers: { 'Retry-After': '60' } }],
  '202 pending': [{ route: 'claim', httpStatus: 202, rawBody: JSON.stringify({ success: false, status: 'pending', receipt }) }],
  '200 transfer reported': [{ route: 'claim', httpStatus: 200, rawBody: JSON.stringify({ success: true, status: 'finalized', txHash, amount: 10 }) }],
  'Lost response then busy': [{ route: 'claim', transportError: true }, { route: 'claim', httpStatus: 503, rawBody: '{"reason":"faucet_busy","action":"retry_later","queue":"busy"}' }],
  'Contradictory response': [{ route: 'claim', httpStatus: 503, rawBody: '{"reason":"faucet_busy","action":"retry_later","queue":"busy","success":true}' }],
  'Full sequence': [{ route: 'claim', httpStatus: 429, rawBody: '{"reason":"ip_cooldown","action":"retry_later"}', headers: { 'Retry-After': '30' } }, { route: 'claim', httpStatus: 202, rawBody: JSON.stringify({ success: false, status: 'pending', receipt }) }, { route: 'status', httpStatus: 200, rawBody: JSON.stringify({ success: true, status: 'included', txHash, amount: 10 }) }]
};
