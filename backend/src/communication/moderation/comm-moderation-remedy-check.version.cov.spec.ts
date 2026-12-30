import { PrismaService } from '../../prisma/prisma.service';
import type { CommModerationRemedyDto } from '../dto/comm-moderation.dto';
import type { ModerationCase } from './comm-moderation-case.helper';
import type { ModerationStepRow } from './comm-moderation-rules.helper';
import { recheckRemedy } from './comm-moderation-remedy-check.helper';

const TENANT = 'tenant-1';
const MESSAGE = 'msg-1';

const upheld = (seq: number, named: string[]): ModerationStepRow => ({
  id: `step-${seq}`,
  seq,
  kind: 'OUTCOME',
  outcome: 'upheld',
  actor_id: 'admin-1',
  reasons: 'upheld',
  created_at: new Date('2026-01-01T00:00:00.000Z'),
  named_version_ids: named,
});

const caseOf = (steps: ModerationStepRow[]): ModerationCase => ({
  report: {
    id: 'report-1',
    purpose: 'moderation',
    reason_code: 'harassment',
    evidence_digest: 'digest',
  },
  parties: { reporterId: 'reporter-1', senderId: 'sender-1' },
  target: { conversationId: 'conv-1', messageId: MESSAGE },
  steps,
});

const restoreVersion = (versionId: string): CommModerationRemedyDto => ({
  kind: 'message_version',
  target_ref: versionId,
});

/** Stored versions of the reported message, as the tenant-predicated read answers them. */
function tx(versions: Array<{ id: string; version_no: number }>) {
  const findMany = jest.fn().mockResolvedValue(versions);
  const client = Object.assign(Object.create(PrismaService.prototype), {
    conversation_message_versions: { findMany },
  });
  return { client, findMany };
}

describe('recheckRemedy: message_version restoration', () => {
  it('scopes the version read to the tenant and the reported message', async () => {
    const t = tx([]);

    await recheckRemedy(
      t.client,
      TENANT,
      caseOf([upheld(1, ['v1'])]),
      restoreVersion('v1'),
      new Date(),
    );

    expect(t.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: TENANT,
          message_id: MESSAGE,
        }),
      }),
    );
  });

  it('records a version the case does not hold as not in case', async () => {
    const t = tx([]);

    await expect(
      recheckRemedy(
        t.client,
        TENANT,
        caseOf([upheld(1, ['v1'])]),
        restoreVersion('v1'),
        new Date(),
      ),
    ).resolves.toBe('not_restored_not_in_case');
  });

  it('does not restore a stored version that the upheld outcome does not name', async () => {
    const t = tx([{ id: 'v2', version_no: 2 }]);

    await expect(
      recheckRemedy(
        t.client,
        TENANT,
        caseOf([upheld(1, ['v1'])]),
        restoreVersion('v2'),
        new Date(),
      ),
    ).resolves.toBe('not_restored_version_not_named');
  });

  it('does not restore a version when no upheld outcome names any version', async () => {
    const t = tx([{ id: 'v2', version_no: 2 }]);

    await expect(
      recheckRemedy(
        t.client,
        TENANT,
        caseOf([]),
        restoreVersion('v2'),
        new Date(),
      ),
    ).resolves.toBe('not_restored_version_not_named');
  });

  it('restores the newest version that the upheld outcome names', async () => {
    const t = tx([
      { id: 'v1', version_no: 1 },
      { id: 'v2', version_no: 2 },
    ]);

    await expect(
      recheckRemedy(
        t.client,
        TENANT,
        caseOf([upheld(1, ['v1', 'v2'])]),
        restoreVersion('v2'),
        new Date(),
      ),
    ).resolves.toBe('restored');
  });

  it('does not restore a named version superseded by a newer named version', async () => {
    const t = tx([
      { id: 'v1', version_no: 1 },
      { id: 'v2', version_no: 2 },
    ]);

    await expect(
      recheckRemedy(
        t.client,
        TENANT,
        caseOf([upheld(1, ['v1', 'v2'])]),
        restoreVersion('v1'),
        new Date(),
      ),
    ).resolves.toBe('not_restored_version_not_named');
  });

  it('judges the version against the latest upheld outcome only', async () => {
    const versions = [
      { id: 'v1', version_no: 1 },
      { id: 'v2', version_no: 2 },
    ];
    const steps = [upheld(1, ['v1']), upheld(2, ['v2'])];

    await expect(
      recheckRemedy(
        tx(versions).client,
        TENANT,
        caseOf(steps),
        restoreVersion('v2'),
        new Date(),
      ),
    ).resolves.toBe('restored');
    await expect(
      recheckRemedy(
        tx(versions).client,
        TENANT,
        caseOf(steps),
        restoreVersion('v1'),
        new Date(),
      ),
    ).resolves.toBe('not_restored_version_not_named');
  });
});
