import { analyze, renderMarkdown, type Analysis } from '../src/report.js';
import type { Observation } from '../src/classifier.js';
import { parseObservations } from '../src/input.js';
import { examples } from './examples.js';
import './style.css';

const el = <T extends HTMLElement>(id: string): T => document.getElementById(id) as T;
const status = el<HTMLSelectElement>('http-status');
const route = el<HTMLSelectElement>('route');
const retry = el<HTMLInputElement>('retry');
const ray = el<HTMLInputElement>('ray');
const raw = el<HTMLTextAreaElement>('raw');
const message = el<HTMLElement>('message');
const list = el<HTMLOListElement>('observations');
const result = el<HTMLElement>('result');
const example = el<HTMLSelectElement>('example');
let observations: Observation[] = [];
let last: { rows: Observation[]; analysis: Analysis } | null = null;
let generation = 0;
let editingIndex: number | null = null;
let editSnapshot: FormSnapshot | null = null;
let formBeforeEdit: FormSnapshot | null = null;
type FormSnapshot = { status: string; route: string; retry: string; ray: string; raw: string };
const snapshot = (): FormSnapshot => ({ status: status.value, route: route.value, retry: retry.value, ray: ray.value, raw: raw.value });
function restore(value: FormSnapshot): void {
  status.value = value.status; route.value = value.route; retry.value = value.retry;
  ray.value = value.ray; raw.value = value.raw; raw.disabled = status.value === 'other';
}
function invalidate(): void {
  last = null;
  result.hidden = true;
  el<HTMLElement>('result-empty').hidden = false;
  el<HTMLElement>('summary').replaceChildren();
  el<HTMLElement>('metrics').replaceChildren();
  el<HTMLElement>('result-rows').replaceChildren();
  const badge = el<HTMLElement>('result-badge');
  badge.textContent = 'Waiting for input';
  delete badge.dataset.stage;
  for (const id of ['copy-md', 'copy-json', 'download']) el<HTMLButtonElement>(id).disabled = true;
}
function setEditMode(index: number | null): void {
  editingIndex = index;
  const editing = index !== null;
  el<HTMLButtonElement>('save-edit').hidden = !editing;
  el<HTMLButtonElement>('cancel-edit').hidden = !editing;
  el<HTMLButtonElement>('add').disabled = editing;
  el<HTMLButtonElement>('analyze').disabled = editing;
}
const isRow = (value: unknown): value is Record<string, unknown> => value !== null && typeof value === 'object' && !Array.isArray(value);
const headerEntries = (value: unknown, name: string): [string, unknown][] =>
  isRow(value) ? Object.entries(value).filter(([key]) => key.toLowerCase() === name) : [];
function headerDisplay(value: unknown, name: string): string {
  const values = headerEntries(value, name).map(([, item]) => item);
  if (values.length === 0) return '';
  if (name === 'retry-after') {
    const numeric = values.map(item => typeof item === 'string' || typeof item === 'number' ? String(item) : '');
    if (numeric.every(item => /^(0|[1-9][0-9]{0,7})$/.test(item) && Number(item) <= 2_592_000))
      return String(Math.max(...numeric.map(Number)));
  }
  return typeof values[0] === 'string' ? values[0] : 'Unsupported value recorded';
}
function unusedHeaderName(headers: Record<string, unknown>, name: string): string {
  if (!Object.hasOwn(headers, name)) return name;
  const lower = name.toLowerCase();
  const letters = [...lower].map((char, index) => /[a-z]/.test(char) ? index : -1).filter(index => index >= 0);
  for (let mask = 1; mask < 2 ** letters.length; mask++) {
    const candidate = [...lower];
    letters.forEach((index, bit) => { if (mask & (1 << bit)) candidate[index] = candidate[index]!.toUpperCase(); });
    const key = candidate.join('');
    if (!Object.hasOwn(headers, key)) return key;
  }
  throw new Error('Too many case-insensitive header variants.');
}

const explanations: Record<string, string> = {
  EDGE_BUSY_REFUSAL: 'The recorded queue was busy. Review the claim and wait before considering the same nonce.',
  BUSY_QUEUE_NOT_RECORDED: 'The faucet reported busy, but queue evidence is missing. Earlier admission cannot be ruled out.',
  BUSY_QUEUE_NOT_PROVEN: 'The queue value does not prove a pre-origin refusal. Keep the nonce.',
  RATE_LIMITED: 'The service rate limited this observation. Wait and review; admission is not guaranteed.',
  PENDING_RECEIPT: 'A receipt was reported as pending. Keep the nonce and verify through trusted channels.',
  TRANSFER_REPORTED: 'The server reported a transfer. Independent chain finality is not verified here.',
  TRANSPORT_OUTCOME_UNKNOWN: 'The response was lost. The claim outcome is unknown; keep the nonce.',
  DUPLICATE_JSON_KEY: 'Duplicate JSON keys make this response ambiguous. Keep the nonce.',
  MALFORMED_JSON: 'The response is not valid JSON. Its claim outcome remains unknown.',
  JSON_DEPTH_LIMIT: 'The response is too deeply nested to analyze safely. Keep the nonce.'
};
function say(text: string, error = false): void { message.textContent = text; message.classList.toggle('error', error); }
function formObservation(base?: Observation, original?: FormSnapshot): Observation {
  const next: Observation = base ? { ...base } : {};
  const changed = (key: keyof FormSnapshot): boolean => !original || snapshot()[key] !== original[key];
  if (changed('route')) next.route = route.value;
  if (changed('status')) {
    if (status.value === 'other') {
      delete next.httpStatus; next.transportError = true;
      delete next.body; delete next.rawBody;
    } else {
      delete next.transportError; next.httpStatus = Number(status.value);
    }
  }
  if (status.value !== 'other' && changed('raw')) {
    if (!raw.value.trim()) throw new Error('Paste a JSON response body.');
    if (new TextEncoder().encode(raw.value).length > 65_536) throw new Error('Response exceeds 64 KB.');
    delete next.body; next.rawBody = raw.value;
  }
  if (changed('retry') && retry.value.trim()) {
    const headers: Record<string, unknown> = isRow(next.headers) ? { ...next.headers } : {};
    headers[unusedHeaderName(headers, 'Retry-After')] = retry.value.trim();
    next.headers = headers;
  }
  if (changed('ray') && ray.value.trim()) {
    const headers: Record<string, unknown> = isRow(next.headers) ? { ...next.headers } : {};
    headers[unusedHeaderName(headers, 'CF-Ray')] = ray.value.trim();
    next.headers = headers;
  }
  return next;
}
function fill(row: Observation): void {
  const importedStatus = typeof row.httpStatus === 'number' && Number.isInteger(row.httpStatus)
    && row.httpStatus >= 100 && row.httpStatus <= 599 && !row.transportError
    ? String(row.httpStatus) : 'other';
  if (importedStatus !== 'other' && ![...status.options].some(option => option.value === importedStatus)) {
    const option = document.createElement('option'); option.value = importedStatus;
    option.textContent = `HTTP ${importedStatus}`; option.dataset.imported = 'true'; status.append(option);
  }
  status.value = importedStatus;
  route.value = row.route === 'status' ? 'status' : 'claim';
  raw.value = typeof row.rawBody === 'string' ? row.rawBody : row.body === undefined ? '' : JSON.stringify(row.body, null, 2);
  retry.value = headerDisplay(row.headers, 'retry-after');
  ray.value = headerDisplay(row.headers, 'cf-ray');
  raw.disabled = status.value === 'other';
}
function addCard(parent: HTMLElement, label: string, value: string): void {
  const card = document.createElement('div'); card.className = 'metric';
  const a = document.createElement('span'); a.textContent = label;
  const b = document.createElement('strong'); b.textContent = value;
  card.append(a, b); parent.append(card);
}
function renderList(): void {
  list.replaceChildren(); el<HTMLElement>('count').textContent = `${observations.length} / 100`;
  observations.forEach((row, i) => {
    const li = document.createElement('li');
    const routeLabel = row.route === 'status' ? 'status' : row.route === undefined || row.route === 'claim' ? 'claim' : 'invalid route';
    const statusLabel = typeof row.httpStatus === 'number' && Number.isInteger(row.httpStatus)
      && row.httpStatus >= 100 && row.httpStatus <= 599 ? `HTTP ${row.httpStatus}` : 'invalid HTTP status';
    const name = document.createElement('span'); name.textContent = `${i + 1}. ${routeLabel} · ${row.transportError ? 'lost response' : statusLabel}`;
    const edit = document.createElement('button'); edit.textContent = 'Edit'; edit.type = 'button'; edit.setAttribute('aria-label', `Edit observation ${i + 1}`);
    edit.onclick = () => {
      generation++;
      invalidate();
      formBeforeEdit = snapshot();
      fill(row);
      editSnapshot = snapshot();
      setEditMode(i);
      say('Editing observation in place. Save or cancel to keep its position. Existing Retry-After evidence is retained.');
      raw.focus();
    };
    const remove = document.createElement('button'); remove.textContent = 'Remove'; remove.type = 'button'; remove.setAttribute('aria-label', `Remove observation ${i + 1}`);
    remove.onclick = () => {
      generation++;
      setEditMode(null); editSnapshot = null; formBeforeEdit = null;
      observations.splice(i, 1); invalidate(); renderList(); say('Observation removed.');
    };
    li.append(name, edit, remove); list.append(li);
  });
  el<HTMLButtonElement>('analyze-sequence').disabled = observations.length === 0;
  el<HTMLButtonElement>('remove-all').disabled = observations.length === 0;
}
function show(rows: Observation[]): boolean {
  try {
    const analysis = analyze(rows); last = { rows: [...rows], analysis };
    el<HTMLElement>('result-empty').hidden = true; result.hidden = false;
    const badge = el<HTMLElement>('result-badge'); badge.textContent = analysis.state.stage;
    badge.dataset.stage = analysis.state.stage;
    const summary = el<HTMLElement>('summary'); summary.textContent = analysis.state.stage === 'TRANSFER_REPORTED'
      ? 'Transfer reported by server. Verify canonical finality independently.'
      : analysis.state.stage === 'PENDING' ? 'A receipt is pending. Keep the nonce.'
      : analysis.state.unresolvedHistory ? 'Outcome unresolved. Keep the nonce and review the full history.'
      : 'Review this observation before any further claim action. The nonce remains locked.';
    const metrics = el<HTMLElement>('metrics'); metrics.replaceChildren();
    const final = analysis.observations.at(-1)!;
    const values: [string, string][] = [
      ['Classification', final.code], ['Admission', final.admission], ['Queue evidence', final.queueEvidence],
      ['Nonce disposition', final.nonceDisposition], ['Retry-After', final.retryAfterSeconds === null ? 'Unknown / none' : `${final.retryAfterSeconds} s minimum`],
      ['Pending receipt', analysis.state.receiptEverSeen ? 'Seen' : 'Not seen'], ['Unresolved history', String(analysis.state.unresolvedHistory)],
      ['Last check unknown', String(analysis.state.lastCheckUnknown)], ['Server-reported finality', final.serverFinality],
      ['Independent finality', analysis.state.independentFinality], ['Aggregate claim state', analysis.state.stage],
      ['Safe next action', 'Keep nonce; human review. Never auto retry.']
    ];
    values.forEach(([label, value]) => addCard(metrics, label, value));
    const out = el<HTMLElement>('result-rows'); out.replaceChildren();
    analysis.observations.forEach((item, i) => {
      const p = document.createElement('p');
      p.textContent = `${i + 1}. ${item.code}: ${explanations[item.code] ?? 'The observed response does not establish a safe claim outcome. Keep the nonce.'}`;
      out.append(p);
    });
    for (const id of ['copy-md', 'copy-json', 'download']) el<HTMLButtonElement>(id).disabled = false;
    say(`Analyzed ${rows.length} observation${rows.length === 1 ? '' : 's'} locally.`);
    return true;
  } catch (error) {
    invalidate();
    say(error instanceof Error && error.message.startsWith('FORBIDDEN_') ? 'Contradictory sequence: an unsafe state transition was blocked.' : 'Could not analyze this sequence.', true);
    return false;
  }
}
for (const name of Object.keys(examples)) { const o = document.createElement('option'); o.value = name; o.textContent = name; example.append(o); }
example.onchange = () => {
  const rows = examples[example.value]; if (!rows) return;
  generation++; setEditMode(null); editSnapshot = null; formBeforeEdit = null; invalidate();
  observations = rows.length > 1 ? [...rows] : []; fill(rows[0]!); renderList();
  if (show(rows)) say(`Loaded synthetic example: ${example.value}.`);
};
status.onchange = () => { raw.disabled = status.value === 'other'; };
for (const control of [status, route, retry, ray, raw]) control.addEventListener('input', () => { generation++; invalidate(); });
el<HTMLButtonElement>('analyze').onclick = () => { try { show([formObservation()]); } catch (e) { invalidate(); say((e as Error).message, true); } };
el<HTMLButtonElement>('add').onclick = () => {
  try {
    if (observations.length >= 100) throw new Error('Maximum 100 observations.');
    const row = formObservation(); generation++; observations.push(row); invalidate(); renderList(); say('Observation added.');
  } catch (e) { say((e as Error).message, true); }
};
el<HTMLButtonElement>('save-edit').onclick = () => {
  if (editingIndex === null || !editSnapshot) return;
  try {
    const row = formObservation(observations[editingIndex], editSnapshot);
    generation++; observations[editingIndex] = row;
    setEditMode(null); editSnapshot = null; formBeforeEdit = null;
    invalidate(); renderList(); say('Observation saved at its original position. Earlier Retry-After evidence was retained.');
  } catch (e) { say((e as Error).message, true); }
};
el<HTMLButtonElement>('cancel-edit').onclick = () => {
  generation++; if (formBeforeEdit) restore(formBeforeEdit);
  setEditMode(null); editSnapshot = null; formBeforeEdit = null;
  invalidate(); say('Edit cancelled. Sequence unchanged.');
};
el<HTMLButtonElement>('analyze-sequence').onclick = () => show(observations);
function reset(): void {
  generation++; observations = []; setEditMode(null); editSnapshot = null; formBeforeEdit = null;
  status.querySelectorAll('option[data-imported="true"]').forEach(option => option.remove());
  status.value = '503'; route.value = 'claim'; raw.value = ''; raw.disabled = false;
  retry.value = ''; ray.value = ''; example.value = ''; el<HTMLInputElement>('file').value = '';
  invalidate(); renderList(); say('All entered data cleared.');
}
el<HTMLButtonElement>('clear').onclick = reset;
el<HTMLButtonElement>('remove-all').onclick = () => {
  generation++; observations = []; setEditMode(null); editSnapshot = null; formBeforeEdit = null;
  invalidate(); renderList(); say('Sequence cleared.');
};
async function loadFile(file: File): Promise<void> {
  const request = ++generation;
  invalidate();
  try {
    if (file.size > 1_048_576) throw new Error('File exceeds 1 MB.');
    const text = await file.text();
    if (request !== generation) return;
    const rows = parseObservations(text);
    observations = rows;
    setEditMode(null); editSnapshot = null; formBeforeEdit = null;
    renderList();
    if (show(rows)) say(`Loaded and analyzed ${rows.length} observation${rows.length === 1 ? '' : 's'} locally.`);
  } catch {
    if (request === generation) say('Invalid file, duplicate JSON key, excessive depth, or input limit exceeded.', true);
  }
}
const file = el<HTMLInputElement>('file'); file.onchange = () => { if (file.files?.[0]) void loadFile(file.files[0]); file.value = ''; };
const drop = el<HTMLElement>('drop'); drop.ondragover = e => { e.preventDefault(); drop.classList.add('drag'); }; drop.ondragleave = () => drop.classList.remove('drag'); drop.ondrop = e => { e.preventDefault(); drop.classList.remove('drag'); if (e.dataTransfer?.files[0]) void loadFile(e.dataTransfer.files[0]); };
drop.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); file.click(); } };
async function copy(text: string): Promise<void> { try { await navigator.clipboard.writeText(text); say('Copied sanitized report.'); } catch { say('Copy failed. Use a secure localhost or HTTPS page and allow clipboard access.', true); } }
el<HTMLButtonElement>('copy-md').onclick = () => { if (last) void copy(renderMarkdown(last.rows)); };
el<HTMLButtonElement>('copy-json').onclick = () => { if (last) void copy(JSON.stringify(last.analysis, null, 2)); };
el<HTMLButtonElement>('download').onclick = () => { if (!last) return; const url = URL.createObjectURL(new Blob([renderMarkdown(last.rows)], { type: 'text/markdown' })); const a = document.createElement('a'); a.href = url; a.download = 'pulse-flop-diagnostic.md'; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000); say('Downloaded sanitized report.'); };
renderList();
