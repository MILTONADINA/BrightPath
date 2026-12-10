import { createHash } from 'crypto';
import { FileReservationService } from './file-reservation.service';
import { FileConfirmationService } from './file-confirmation.service';
import { FILE_PURPOSE_POLICIES } from './file-lifecycle-policy';
import {
  FakeLifecycleDb,
  FakeObjectStore,
  SCHOOL_A,
  callerFor,
  seedSchoolAuthority,
} from './file-lifecycle-fakes.spec-helper';

jest.mock('./file-lifecycle-policy', () => ({
  ...jest.requireActual('./file-lifecycle-policy'),
  FILE_OPERATIONS_ENABLED: true,
  FILE_TENANT_BYTE_QUOTA: BigInt(1_000_000_000),
}));
jest.mock(
  '../../common/capabilities/durable-process-files-intake.capabilities',
  () => ({
    ...jest.requireActual(
      '../../common/capabilities/durable-process-files-intake.capabilities',
    ),
    isDurableProcessFilesIntakeGranted: (_op: string, roles: string[]) =>
      roles.includes('teacher'),
  }),
);

const PNG = Buffer.from('89504e470d0a1a0a0000000049454e44', 'hex');
const SHA = (bytes: Buffer) => createHash('sha256').update(bytes).digest('hex');
async function world(bytes = PNG) {
  const db = new FakeLifecycleDb();
  const store = new FakeObjectStore();
  seedSchoolAuthority(db);
  const ref = (
    await new FileReservationService(db.client, store).reserve(
      {
        purpose: 'avatar',
        scope_ref: SCHOOL_A,
        expected_bytes: bytes.length,
        content_type: 'image/png',
        checksum: SHA(bytes),
        intent_id: '66666666-6666-4666-8666-666666666666',
      },
      callerFor(),
    )
  ).reservation_ref;
  store.stored.set(String(db.objects[0].server_path), {
    bytes: bytes.length,
    sha256: SHA(bytes),
    head: Uint8Array.from(bytes.subarray(0, 16)),
  });
  return {
    db,
    store,
    confirm: () =>
      new FileConfirmationService(db.client, store).confirm(
        ref,
        {
          bytes: Number(db.objects[0].bytes),
          checksum: String(db.objects[0].checksum),
        },
        callerFor(),
      ),
  };
}

describe('INV-STORAGE-031 current file-object confirmation content policy', () => {
  it.each([
    Buffer.from('<html><script>alert(1)</script>'),
    Buffer.from('MZ executable'),
    Buffer.from([0xff, 0xd8, 0xff]),
  ])(
    'refuses bytes with the correct size and hash but not the declared PNG signature',
    async (bytes) => {
      const w = await world(bytes);
      await expect(w.confirm()).rejects.toMatchObject({
        code: 'FILE.DIGEST.CONFLICT',
      });
      expect(w.db.objects[0].state).toBe('RESERVED');
    },
  );
  it('rechecks the current purpose allowlist at confirmation', async () => {
    const w = await world();
    // Model a purpose-policy change after reservation, not a client-controlled type.
    w.db.objects[0].purpose = 'document';
    w.db.objects[0].content_type = 'image/webp';
    w.store.stored.set(String(w.db.objects[0].server_path), {
      bytes: PNG.length,
      sha256: SHA(PNG),
      head: Buffer.from('RIFF0000WEBP'),
    });
    await expect(w.confirm()).rejects.toMatchObject({
      code: 'FILE.TYPE_NOT_ALLOWED',
    });
    expect(w.db.objects[0].state).toBe('RESERVED');
  });
  it('rechecks the purpose ceiling before any provider inspection', async () => {
    const w = await world();
    w.db.objects[0].bytes = BigInt(FILE_PURPOSE_POLICIES.avatar.maxBytes + 1);
    const inspect = jest.spyOn(w.store, 'inspect');
    await expect(w.confirm()).rejects.toMatchObject({
      code: 'FILE.SIZE_EXCEEDED',
    });
    expect(inspect).not.toHaveBeenCalled();
    expect(w.db.objects[0].state).toBe('RESERVED');
  });
  it('does not trust a confirmation DTO or checksum over the actual stored size', async () => {
    const w = await world();
    const facts = w.store.stored.get(String(w.db.objects[0].server_path));
    expect(facts).toBeDefined();
    w.store.stored.set(String(w.db.objects[0].server_path), {
      ...facts!,
      bytes: PNG.length + 1,
    });
    await expect(w.confirm()).rejects.toMatchObject({
      code: 'FILE.DIGEST.CONFLICT',
    });
    expect(w.db.objects[0].state).toBe('RESERVED');
  });
  it('quarantines matching allowed bytes without marking usable', async () => {
    const w = await world();
    await expect(w.confirm()).resolves.toMatchObject({
      state: 'QUARANTINED',
      replayed: false,
    });
    expect(w.db.evidence).toHaveLength(0);
  });
});
