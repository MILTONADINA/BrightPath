/**
 * BP-ERROR-CONTRACT-001: every code wave a1 sends is registered, with the
 * status it is sent with and without renaming it on the wire. The codes are
 * read from the sources that throw them, so a new one cannot be forgotten.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { refuse } from '../../departments/school-records/school-record.types';
import { LearnerRecordRefusal } from '../../students/learner-records/learner-record.refusal';
import { registryEntryFor } from './error-contract.registry';

const SRC = join(__dirname, '../..');
const sources = (folder: string) =>
  readdirSync(join(SRC, folder))
    .filter((name) => name.endsWith('.ts') && !/spec|\.test\./.test(name))
    .map((name) => readFileSync(join(SRC, folder, name), 'utf8'))
    .join('\n');
const found = (folder: string, pattern: RegExp) => [
  ...new Set([...sources(folder).matchAll(pattern)].map((match) => match[1])),
];

const approver = found('approver-grants', /'(APPROVER_[A-Z_]+)'/g).filter(
  // A decision value and an internal token, never a wire code.
  (code) => !['APPROVER_FAMILIES', 'APPROVER_OPERATION_PREFIX'].includes(code),
);
const learner = found(
  'students/learner-records',
  /'(LEARNER_RECORD\.[A-Z_.]+)'/g,
);
const school = found('departments/school-records', /^ {2}([A-Z_]+): \[/gm).map(
  (reason) => `SCHOOL_RECORD.${reason}`,
);
const exams = found('exams', /'(EXAMS\.PRACTICE_CATALOGUE\.[A-Z_]+)'/g);

describe('BP-ERROR-CONTRACT-001 wave a1 codes', () => {
  it('finds the codes of all four branches', () => {
    expect(approver).toHaveLength(24);
    expect(learner).toHaveLength(7);
    expect(school).toHaveLength(12);
    expect(exams).toHaveLength(1);
  });

  it.each([...approver, ...learner, ...school, ...exams])(
    '%s is registered',
    (code) => {
      expect(registryEntryFor(code)).not.toBeNull();
    },
  );

  it.each(school)(
    '%s is registered with the status it is sent with',
    (code) => {
      const reason = code.slice('SCHOOL_RECORD.'.length);
      const thrown = Reflect.apply(refuse, undefined, [reason]);
      expect(registryEntryFor(code)?.status).toBe(thrown.getStatus());
    },
  );

  it.each(learner)(
    '%s is registered with the status and details it is sent with',
    (code) => {
      const thrown: LearnerRecordRefusal = Reflect.construct(
        LearnerRecordRefusal,
        [code],
      );
      const entry = registryEntryFor(code);
      expect(entry?.status).toBe(thrown.getStatus());
      const body: object = Object(thrown.getResponse());
      const details: unknown = Reflect.get(body, 'details');
      for (const key of Object.keys(Object(details ?? {}))) {
        expect(entry?.details).toContain(key);
      }
    },
  );
});
