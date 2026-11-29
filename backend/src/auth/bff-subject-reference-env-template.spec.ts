import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { BFF_SUBJECT_REFERENCE_ENV } from './bff-subject-reference.helper';

/**
 * ADR-007 §7: without the subject-reference key every sign-in and refresh
 * answers 503. A template that omits the name leaves an operator no way to
 * learn it, so each backend env template names it (a comment line, never a
 * value) with the reader's own exported name.
 */
const TEMPLATES = ['.env.example', '.env.production.example'] as const;

describe('the backend env templates name the subject-reference key', () => {
  it.each(TEMPLATES)('%s names it, commented and without a value', (file) => {
    const text = readFileSync(join(__dirname, '..', '..', file), 'utf8');
    const lines = text
      .split('\n')
      .filter((l) => l.includes(BFF_SUBJECT_REFERENCE_ENV.key));
    expect(lines.length).toBeGreaterThanOrEqual(1);
    const assignment = lines.find((l) =>
      l.startsWith(`# ${BFF_SUBJECT_REFERENCE_ENV.key}=`),
    );
    expect(assignment).toBeDefined();
    expect(assignment).toMatch(
      new RegExp(`^# ${BFF_SUBJECT_REFERENCE_ENV.key}=\\s*(#.*)?$`),
    );
    expect(text).not.toMatch(
      new RegExp(`^${BFF_SUBJECT_REFERENCE_ENV.key}=\\S`, 'm'),
    );
  });
});
