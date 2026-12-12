import type { Observation } from './classifier.js';

export const MAX_INPUT_BYTES = 1_048_576;
export const MAX_OBSERVATIONS = 100;
export const MAX_DEPTH = 64;

/** JSON syntax is validated first; this token walk retains duplicate key spelling and depth. */
export function parseStrictJson(raw: string, maxBytes = MAX_INPUT_BYTES): unknown {
  if (new TextEncoder().encode(raw).length > maxBytes) throw new Error('INPUT_LIMIT');
  const value: unknown = JSON.parse(raw);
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
        if (frame.keys.has(key)) throw new Error('DUPLICATE_JSON_KEY');
        frame.keys.add(key);
        frame.expectsKey = false;
      }
      continue;
    }
    if (char === '{' || char === '[') {
      stack.push(char === '{' ? { kind: 'object', keys: new Set<string>(), expectsKey: true } : { kind: 'array' });
      if (stack.length > MAX_DEPTH) throw new Error('JSON_DEPTH_LIMIT');
    } else if (char === '}' || char === ']') stack.pop();
    else if (char === ',') {
      const frame = stack.at(-1);
      if (frame?.kind === 'object') frame.expectsKey = true;
    }
  }
  return value;
}

export function parseObservations(raw: string): Observation[] {
  const value = parseStrictJson(raw);
  const rows = Array.isArray(value) ? value : value !== null && typeof value === 'object'
    && 'observations' in value ? (value as { observations: unknown }).observations : null;
  if (!Array.isArray(rows) || rows.length === 0 || rows.length > MAX_OBSERVATIONS
      || rows.some(row => row === null || typeof row !== 'object' || Array.isArray(row)))
    throw new Error('INPUT_SHAPE');
  return rows as Observation[];
}
