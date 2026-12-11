import type { Classification } from './classifier.js';

export type Stage = 'UNOBSERVED' | 'REFUSED' | 'PENDING' | 'UNKNOWN' | 'TRANSFER_REPORTED';
export interface ClaimState {
  stage: Stage;
  receiptEverSeen: boolean;
  transferEverReported: boolean;
  unresolvedHistory: boolean;
  lastCheckUnknown: boolean;
  nonceLocked: true;
  spendable: false;
  independentFinality: 'NOT_VERIFIED';
}

export const initialState = (): ClaimState => ({
  stage: 'UNOBSERVED', receiptEverSeen: false, transferEverReported: false,
  unresolvedHistory: false, lastCheckUnknown: false,
  nonceLocked: true, spendable: false, independentFinality: 'NOT_VERIFIED'
});

/** Pure reducer. It never releases the nonce or treats a server report as chain proof. */
export function advance(state: ClaimState, result: Classification): ClaimState {
  if (state.transferEverReported && result.admission !== 'TRANSFER_REPORTED') {
    if (result.route === 'status' && result.code !== 'TRANSFER_FAILED_REPORTED')
      return { ...state, lastCheckUnknown: true };
    throw new Error('FORBIDDEN_TERMINAL_REVERSAL');
  }
  if (state.receiptEverSeen && result.admission === 'EDGE_REFUSED')
    throw new Error('FORBIDDEN_PENDING_TO_PRE_ORIGIN');
  if (result.admission === 'TRANSFER_REPORTED') {
    return { ...state, stage: 'TRANSFER_REPORTED', transferEverReported: true,
      lastCheckUnknown: false };
  }
  if (result.admission === 'PENDING') {
    return { ...state, stage: 'PENDING', receiptEverSeen: true, lastCheckUnknown: false };
  }
  if (state.receiptEverSeen) {
    return { ...state, stage: 'PENDING',
      lastCheckUnknown: state.lastCheckUnknown || result.route === 'status' };
  }
  if (result.admission === 'UNKNOWN')
    return { ...state, stage: 'UNKNOWN',
      unresolvedHistory: true,
      lastCheckUnknown: result.route === 'status' };
  if (state.unresolvedHistory)
    return { ...state, stage: 'UNKNOWN' };
  if (result.admission === 'REFUSED_ORIGIN_UNPROVEN')
    return { ...state, stage: 'REFUSED', unresolvedHistory: true };
  if (result.admission === 'EDGE_REFUSED' || result.admission === 'RATE_LIMITED') {
    return { ...state, stage: 'REFUSED' };
  }
  return { ...state, stage: 'UNKNOWN' };
}
