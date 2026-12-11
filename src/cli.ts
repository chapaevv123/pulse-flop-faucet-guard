#!/usr/bin/env node
import { readFileSync, statSync } from 'node:fs';
import { analyze, renderMarkdown } from './report.js';
import type { Observation } from './classifier.js';

function main(args: string[]): number {
  if (args.length < 1 || args.length > 2 || args[1] !== undefined && args[1] !== '--markdown') {
    process.stderr.write('Usage: pulse-flop-faucet-guard <local-json-file> [--markdown]\n');
    return 2;
  }
  try {
    if (statSync(args[0]!).size > 1_048_576) throw new Error('INPUT_LIMIT');
    const value: unknown = JSON.parse(readFileSync(args[0]!, 'utf8'));
    const rows = Array.isArray(value) ? value : value !== null && typeof value === 'object'
      && 'observations' in value ? (value as { observations: unknown }).observations : null;
    if (!Array.isArray(rows) || rows.length > 1000
        || rows.some(row => row === null || typeof row !== 'object' || Array.isArray(row)))
      throw new Error('INPUT_SHAPE');
    const observations = rows as Observation[];
    process.stdout.write(args[1] === '--markdown' ? renderMarkdown(observations)
      : JSON.stringify(analyze(observations), null, 2) + '\n');
    return 0;
  } catch (error) {
    const code = error instanceof Error && /^FORBIDDEN_[A-Z_]+$/.test(error.message)
      ? error.message : 'INPUT_INVALID_OR_UNREADABLE';
    process.stderr.write(code + '\n');
    return code.startsWith('FORBIDDEN_') ? 3 : 2;
  }
}

process.exitCode = main(process.argv.slice(2));
