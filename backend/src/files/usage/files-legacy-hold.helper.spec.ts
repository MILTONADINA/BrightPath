/** Feature 55 GR-11: which records make a legacy path's bytes held. */
import { randomUUID } from 'crypto';
import {
  MemoryTable,
  Row,
  asPrisma,
} from '../../release-control/governed/testing/governed-memory.spec-helper';
import { legacyBytesHeld } from './files-legacy-hold.helper';

const TENANT = randomUUID();
const SCHOOL = randomUUID();
const OTHER = randomUUID();
const RECORD = randomUUID();
const OBJECT = randomUUID();
const PATH = `${TENANT}/document/a.pdf`;

interface Named {
  record?: Row;
  object?: Row;
}

function held(holds: Row[], named: Named = {}) {
  const evidence = new MemoryTable();
  evidence.rows.push(...holds);
  const record = { id: RECORD, organization_id: SCHOOL, ...named.record };
  const object = {
    id: OBJECT,
    organization_id: SCHOOL,
    legal_hold: false,
    ...named.object,
  };
  const tx = asPrisma({
    evidence_holds: evidence,
    $queryRaw: (sql: TemplateStringsArray) =>
      Promise.resolve(
        sql.join('?').includes('file_records') ? [record] : [object],
      ),
  });
  return legacyBytesHeld(tx, TENANT, [PATH]);
}

const hold = (over: Row = {}): Row => ({
  id: randomUUID(),
  tenant_id: TENANT,
  organization_id: SCHOOL,
  target_type: 'file_record',
  target_id: RECORD,
  legal_hold: false,
  expires_at: null,
  ...over,
});

const past = new Date('2000-01-01T00:00:00Z');

describe('GR-11 legacy bytes under a hold', () => {
  it.each<[string, Row]>([
    ['on the record', hold()],
    [
      'on the file object',
      hold({ target_type: 'file_object', target_id: OBJECT }),
    ],
    ['tenant-wide', hold({ organization_id: null })],
    ['legal and past its expiry', hold({ legal_hold: true, expires_at: past })],
    ['not yet expired', hold({ expires_at: new Date('2999-01-01') })],
  ])('a hold %s keeps the bytes', async (_name, row) => {
    expect(await held([row])).toBe(true);
  });

  it.each<[string, Row]>([
    ['of another tenant', hold({ tenant_id: OTHER })],
    ['of another school', hold({ organization_id: OTHER })],
    ['that lapsed', hold({ expires_at: past })],
    ['on another file', hold({ target_id: OTHER })],
  ])('a hold %s does not', async (_name, row) => {
    expect(await held([row])).toBe(false);
  });

  it('a file object flagged legal hold keeps the bytes', async () => {
    expect(await held([], { object: { legal_hold: true } })).toBe(true);
  });

  it('a tenant-wide record is held by any school of the tenant', async () => {
    expect(
      await held([hold({ organization_id: OTHER })], {
        record: { organization_id: null },
      }),
    ).toBe(true);
  });
});
