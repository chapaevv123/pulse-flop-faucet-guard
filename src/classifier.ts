/** Offline classification of one observed Testnet faucet HTTP exchange. */
export type Admission =
  | 'UNKNOWN' | 'EDGE_REFUSED' | 'REFUSED_ORIGIN_UNPROVEN'
  | 'RATE_LIMITED' | 'PENDING' | 'TRANSFER_REPORTED';
export type NonceDisposition =
  | 'RETAIN_UNKNOWN' | 'SAME_NONCE_ONLY_AFTER_REVIEW'
  | 'MAY_BE_CONSUMED_REVIEW' | 'RETAIN_PENDING'
  | 'RETAIN_RATE_LIMIT' | 'RETAIN_TRANSFER';
export type ServerFinality = 'NONE' | 'INCLUDED' | 'FINALIZED';
export type QueueEvidence = 'BUSY' | 'MISSING' | 'OTHER' | 'INVALID';

export interface Observation {
  route?: unknown;
  httpStatus?: unknown;
  body?: unknown;
  rawBody?: unknown;
  headers?: unknown;
  transportError?: unknown;
}

export interface Classification {
  code: string;
  route: 'claim' | 'status' | null;
  admission: Admission;
  nonceDisposition: NonceDisposition;
  serverFinality: ServerFinality;
  independentlyFinalized: false;
  spendable: false;
  queueEvidence: QueueEvidence;
  reason: string;
  action: string;
  retryAfterSeconds: number | null;
  receiptPresent: boolean;
  transactionReferencePresent: boolean;
  rayId: string | null;
  warnings: string[];
}

type Row = Record<string, unknown>;
const isRow = (value: unknown): value is Row =>
  value !== null && typeof value === 'object' && !Array.isArray(value);

/** JSON.parse keeps the last duplicate property. Detect duplicates without interpreting values. */
function hasDuplicateJsonKey(raw: string): boolean {
  type Frame = { kind: 'object'; keys: Set<string>; expectsKey: boolean } | { kind: 'array' };
  const stack: Frame[] = [];
  for (let i = 0; i < raw.length; i++) {
    const char = raw[i];
    if (char === '"') {
      const start = i++;
      for (; i < raw.length; i++) {
        if (raw[i] === '\\') { i++; continue; }
        if (raw[i] === '"') break;
      }
      const frame = stack.at(-1);
      if (frame?.kind === 'object' && frame.expectsKey) {
        const key: string = JSON.parse(raw.slice(start, i + 1));
        if (frame.keys.has(key)) return true;
        frame.keys.add(key);
        frame.expectsKey = false;
      }
      continue;
    }
    if (char === '{') stack.push({kind:'object',keys:new Set<string>(),expectsKey:true});
    else if (char === '[') stack.push({kind:'array'});
    else if (char === '}' || char === ']') stack.pop();
    else if (char === ',') {
      const frame = stack.at(-1);
      if (frame?.kind === 'object') frame.expectsKey = true;
    }
  }
  return false;
}

function header(headers: unknown, name: string): unknown {
  if (!isRow(headers)) return undefined;
  const key = Object.keys(headers).find(k => k.toLowerCase() === name);
  return key === undefined ? undefined : headers[key];
}

function seconds(value: unknown): number | null {
  if (typeof value !== 'string' && typeof value !== 'number') return null;
  const text = String(value);
  if (!/^(0|[1-9][0-9]{0,7})$/.test(text)) return null;
  const number = Number(text);
  return Number.isSafeInteger(number) && number <= 2_592_000 ? number : null;
}

function retryDelay(headers: unknown, body: Row, warnings: string[]): number | null {
  if (headers !== undefined && headers !== null && !isRow(headers)) {
    warnings.push('RETRY_AFTER_HEADERS_INVALID');
    return null;
  }
  const rawHeaders = isRow(headers)
    ? Object.entries(headers).filter(([key]) => key.toLowerCase() === 'retry-after').map(([, value]) => value)
    : [];
  const bodyPresent = Object.hasOwn(body, 'retryAfterSeconds');
  const values = [...rawHeaders, ...(bodyPresent ? [body.retryAfterSeconds] : [])];
  if (values.length === 0) return null;
  const parsed = values.map(seconds);
  if (parsed.some(value => value === null)) {
    warnings.push('RETRY_AFTER_UNSUPPORTED_OR_INVALID');
    return null;
  }
  const delays = parsed as number[];
  if (rawHeaders.length > 1 && new Set(delays.slice(0, rawHeaders.length)).size > 1)
    warnings.push('RETRY_AFTER_DUPLICATE_HEADERS_USE_LONGER');
  if (rawHeaders.length > 0 && bodyPresent
      && delays.slice(0, rawHeaders.length).some(value => value !== delays.at(-1)))
    warnings.push('RETRY_AFTER_VALUES_DIFFER_USE_LONGER');
  return Math.max(...delays);
}

function safeRay(value: unknown): string | null {
  return typeof value === 'string' && /^[a-f0-9]{16,32}(?:-[a-z]{3})?$/i.test(value)
    ? value : null;
}

const reasons = new Set([
  'faucet_busy', 'daily_cap', 'agent_daily_cap', 'ip_cooldown',
  'agent_spend_missing', 'transfer_failed', 'signing_held',
  'indexer_unavailable', 'grant_pending', 'grant_transaction_missing'
]);
const actions = new Set(['retry_later', 'fix_request', 'report_to_operator']);
const receiptPattern = /^0x[0-9a-f]{32}$/;
const txPattern = /^0x[0-9a-fA-F]{64}$/;

export function classifyResponse(observation: Observation): Classification {
  const warnings: string[] = [];
  const base: Classification = {
    code: 'UNKNOWN', route: observation.route === undefined || observation.route === 'claim'
      ? 'claim' : observation.route === 'status' ? 'status' : null,
    admission: 'UNKNOWN', nonceDisposition: 'RETAIN_UNKNOWN',
    serverFinality: 'NONE', independentlyFinalized: false, spendable: false,
    queueEvidence: 'MISSING', reason: 'UNRECORDED', action: 'UNRECORDED',
    retryAfterSeconds: null, receiptPresent: false,
    transactionReferencePresent: false, rayId: safeRay(header(observation.headers, 'cf-ray')),
    warnings
  };
  const status = observation.httpStatus;
  if (observation.transportError !== undefined && observation.transportError !== null) {
    base.code = status === undefined || status === null ? 'TRANSPORT_OUTCOME_UNKNOWN'
      : 'CONTRADICTORY_TRANSPORT_AND_HTTP';
    return base;
  }
  if (!Number.isInteger(status) || (status as number) < 100 || (status as number) > 599) {
    base.code = 'HTTP_STATUS_MISSING_OR_INVALID';
    return base;
  }
  if (observation.rawBody !== undefined && observation.body !== undefined) {
    base.code = 'MULTIPLE_BODY_SOURCES';
    return base;
  }
  let body = observation.body;
  if (observation.rawBody !== undefined) {
    if (typeof observation.rawBody !== 'string' || observation.rawBody.length > 65_536) {
      base.code = 'BODY_SIZE_OR_TYPE_INVALID';
      return base;
    }
    try {
      body = JSON.parse(observation.rawBody);
      if (hasDuplicateJsonKey(observation.rawBody)) {
        base.code = 'DUPLICATE_JSON_KEY'; return base;
      }
    }
    catch { base.code = 'MALFORMED_JSON'; return base; }
  }
  if (!isRow(body)) { base.code = 'BODY_NOT_OBJECT'; return base; }
  const route = observation.route === undefined ? 'claim' : observation.route;
  if (route !== 'claim' && route !== 'status') {
    base.code = 'ROUTE_INVALID';
    return base;
  }
  const rawQueue = body.queue;
  base.queueEvidence = rawQueue === undefined ? 'MISSING' : rawQueue === 'busy'
    ? 'BUSY' : typeof rawQueue === 'string' ? 'OTHER' : 'INVALID';
  base.reason = typeof body.reason === 'string' && reasons.has(body.reason)
    ? body.reason : body.reason === undefined ? 'UNRECORDED' : 'OTHER_OR_INVALID';
  base.action = typeof body.action === 'string' && actions.has(body.action)
    ? body.action : body.action === undefined ? 'UNRECORDED' : 'OTHER_OR_INVALID';
  base.retryAfterSeconds = retryDelay(observation.headers, body, warnings);
  if (body.success !== undefined && typeof body.success !== 'boolean') {
    base.code = 'SUCCESS_TYPE_INVALID'; return base;
  }
  if ((body.reason !== undefined && typeof body.reason !== 'string')
      || (body.action !== undefined && typeof body.action !== 'string')
      || (body.queue !== undefined && typeof body.queue !== 'string')) {
    base.code = 'RESPONSE_FIELD_TYPE_INVALID'; return base;
  }
  if ((status as number) === 202) {
    if (body.status !== 'pending' || body.success !== false) {
      base.code = 'PENDING_FIELDS_CONTRADICTORY'; return base;
    }
    if (body.reason !== undefined || body.action !== undefined || body.queue !== undefined) {
      base.code = 'PENDING_REFUSAL_FIELDS_CONTRADICTORY'; return base;
    }
    if (typeof body.receipt !== 'string' || !receiptPattern.test(body.receipt)) {
      base.code = 'PENDING_RECEIPT_MISSING_OR_INVALID'; return base;
    }
    if (body.txHash !== undefined || body.amount !== undefined) {
      base.code = 'PENDING_TRANSFER_FIELDS_CONTRADICTORY'; return base;
    }
    return { ...base, code: 'PENDING_RECEIPT', admission: 'PENDING',
      nonceDisposition: 'RETAIN_PENDING', receiptPresent: true };
  }
  if ((status as number) === 200) {
    if (body.success !== true || (body.status !== 'included' && body.status !== 'finalized')
        || typeof body.txHash !== 'string' || !txPattern.test(body.txHash)
        || !Number.isSafeInteger(body.amount) || (body.amount as number) <= 0
        || body.receipt !== undefined && route === 'claim'
        || body.reason !== undefined || body.action !== undefined || body.queue !== undefined) {
      base.code = 'TRANSFER_FIELDS_MISSING_OR_CONTRADICTORY'; return base;
    }
    return { ...base, code: 'TRANSFER_REPORTED', admission: 'TRANSFER_REPORTED',
      nonceDisposition: 'RETAIN_TRANSFER',
      serverFinality: body.status === 'finalized' ? 'FINALIZED' : 'INCLUDED',
      transactionReferencePresent: true };
  }
  if ((status as number) === 503 && route === 'status') {
    base.code = body.success === true || body.receipt !== undefined || body.txHash !== undefined
      || body.amount !== undefined || body.status !== undefined
      ? 'RECEIPT_STATUS_FIELDS_CONTRADICTORY' : 'RECEIPT_STATUS_UNAVAILABLE';
    return base;
  }
  if ((status as number) === 503) {
    if (base.reason !== 'faucet_busy') {
      base.code = base.reason === 'UNRECORDED' ? 'HTTP_503_UNCLASSIFIED' : 'HTTP_503_OTHER_REFUSAL';
      return base;
    }
    if (body.success === true || body.receipt !== undefined || body.txHash !== undefined
        || body.amount !== undefined || body.status !== undefined) {
      base.code = 'BUSY_FIELDS_CONTRADICTORY'; return base;
    }
    if (base.queueEvidence === 'BUSY' && base.action === 'retry_later') {
      return { ...base, code: 'EDGE_BUSY_REFUSAL', admission: 'EDGE_REFUSED',
        nonceDisposition: 'SAME_NONCE_ONLY_AFTER_REVIEW' };
    }
    return { ...base, code: base.queueEvidence === 'MISSING'
        ? 'BUSY_QUEUE_NOT_RECORDED' : 'BUSY_QUEUE_NOT_PROVEN',
      admission: 'REFUSED_ORIGIN_UNPROVEN',
      nonceDisposition: 'MAY_BE_CONSUMED_REVIEW' };
  }
  if ((status as number) === 429) {
    if (body.success === true || body.receipt !== undefined || body.txHash !== undefined
        || body.amount !== undefined || body.status !== undefined) {
      base.code = 'RATE_LIMIT_FIELDS_CONTRADICTORY'; return base;
    }
    return { ...base, code: 'RATE_LIMITED', admission: 'RATE_LIMITED',
      nonceDisposition: 'RETAIN_RATE_LIMIT' };
  }
  if ((status as number) === 502 && base.reason === 'transfer_failed') {
    if (body.success === true || body.receipt !== undefined || body.txHash !== undefined
        || body.amount !== undefined || body.status !== undefined) {
      base.code = 'TRANSFER_FAILURE_FIELDS_CONTRADICTORY'; return base;
    }
    return { ...base, code: 'TRANSFER_FAILED_REPORTED',
      admission: 'REFUSED_ORIGIN_UNPROVEN', nonceDisposition: 'MAY_BE_CONSUMED_REVIEW' };
  }
  base.code = 'HTTP_OUTCOME_UNCLASSIFIED';
  return base;
}
