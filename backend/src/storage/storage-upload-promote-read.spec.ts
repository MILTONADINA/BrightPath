import { createHash } from 'crypto';
import { FileLifecycleService } from '../files/file-lifecycle.service';
import {
  buildPersistentRead,
  path,
  readCases,
} from './storage-persistent-read.spec-helper';

// Portal's /files/confirm produces quarantine, not read authority. The approved
// scanner fixture exercises promotion; it does not enable any release profile.
describe('SEC-014 confirmed upload -> scan -> immutable storage read', () => {
  it.each(readCases)(
    'keeps the reserved upload readable after scan and staging replacement via $reference $operation',
    async ({ reference, operation }) => {
      const b = await buildPersistentRead();
      const original = 'original staging bytes';
      const digest = createHash('sha256').update(original).digest('hex');
      b.record.lifecycle_state = 'QUARANTINED';
      b.record.custody_state = 'QUARANTINED';
      b.record.confirmed_hash = digest;
      b.record.promoted_object_ref = null;
      b.record.promoted_digest = null;
      b.record.verified_digest = null;
      try {
        await expect(
          b.module
            .get(FileLifecycleService)
            .promote('tenant-a', 'file-id', 'scanner-a'),
        ).resolves.toMatchObject({ lifecycle_state: 'USABLE' });
        expect(b.record).toMatchObject({
          custody_state: 'USABLE',
          verified_digest: digest,
          promoted_digest: digest,
          promoted_object_ref: `tenant-a/promoted/file-id/${digest}`,
        });
        b.objects.set(
          `uploads:${path}`,
          'attacker replaced staging after scan',
        );
        b.from.mockClear();
        const read = await b.read(operation, reference);
        expect(b.from).toHaveBeenCalledWith('file-promoted');
        expect(b.from).not.toHaveBeenCalledWith('uploads');
        if ('buffer' in read) expect(read.buffer.toString()).toBe(original);
        else
          expect(read.signedUrl).toBe(
            `https://fixture.invalid/file-promoted/tenant-a/promoted/file-id/${digest}`,
          );
      } finally {
        await b.module.close();
      }
    },
  );
});
