#!/usr/bin/env node
import { readFileSync } from 'node:fs';
import {
  compareScalarDebt,
  updateShrinkOnlyRatchet,
} from './shrink-only-ratchet.mjs';

function parseScalarWithComments(text) {
  const records = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith('#'));
  if (records.length !== 1 || !/^\d+$/.test(records[0])) {
    throw new Error(`expected exactly one non-negative integer record, found ${records.length}`);
  }
  const value = Number(records[0]);
  if (!Number.isSafeInteger(value)) throw new Error('numeric record is not a safe integer');
  return value;
}

function scalarBaseline(current, _baseline, original) {
  const comments = original
    .split(/\r?\n/)
    .filter((line) => line.trimStart().startsWith('#'));
  return [`${current}`, ...comments, ''].join('\n');
}

function main() {
  const [kind, baselinePath, currentText] = process.argv.slice(2);
  if (kind !== 'scalar' || !baselinePath || !/^\d+$/.test(currentText ?? '')) {
    console.error(`usage: node ${process.argv[1]} scalar BASELINE NON_NEGATIVE_INTEGER`);
    process.exit(2);
  }
  try {
    // Prove the parser sees the existing bytes before the helper is allowed to
    // replace anything. This read is intentionally redundant and keeps CLI
    // diagnostics specific when a shell gate passes the wrong path.
    parseScalarWithComments(readFileSync(baselinePath, 'utf8'));
    const transition = updateShrinkOnlyRatchet({
      baselinePath,
      current: Number(currentText),
      parseBaseline: parseScalarWithComments,
      compare: compareScalarDebt,
      serialize: scalarBaseline,
      label: `scalar ratchet ${baselinePath}`,
    });
    console.log(transition.changed ? 'tightened' : 'unchanged');
  } catch (error) {
    console.error(`FAIL: ${error.message}`);
    process.exit(1);
  }
}

main();
