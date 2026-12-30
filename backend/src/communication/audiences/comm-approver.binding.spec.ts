import { randomUUID } from 'node:crypto';
import { ContextIdFactory } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { approverOperation } from '../../approver-grants/approver-families';
import {
  ADMIN,
  OTHER,
  PERSON,
  SCHOOL,
  TENANT,
  world,
} from '../../approver-grants/approver-grants.spec-helper';
import { PrismaService } from '../../prisma/prisma.service';
import { CommQuietHoursPolicyController } from '../quiet-hours-policy/comm-quiet-hours-policy.controller';
import { CommQuietHoursPolicyModule } from '../quiet-hours-policy/comm-quiet-hours-policy.module';
import { CommQuietHoursSignService } from '../quiet-hours-policy/comm-quiet-hours-sign.service';
import { CommAudiencePublishService } from './comm-audience-publish.service';
import { CommAudienceController } from './comm-audience.controller';
import { CommAudienceModule } from './comm-audience.module';

/**
 * The two communication families are not in the closed list yet (its owner adds
 * them). This suite lists them, to prove both modules answer from the real
 * approver-grants adapter; the module specs show the refusal without it.
 */
jest.mock('../../approver-grants/approver-families', () => {
  const real = jest.requireActual<
    typeof import('../../approver-grants/approver-families')
  >('../../approver-grants/approver-families');
  return {
    ...real,
    approverOperation: (family: string) =>
      family.startsWith('communication.')
        ? `${real.APPROVER_OPERATION_PREFIX}${family}`
        : real.approverOperation(family),
  };
});

/** PERSON and ADMIN are named by the school; ADMIN wrote every draft. */
function school(family: string) {
  const data = world();
  for (const principal_id of [PERSON, ADMIN]) {
    data.nominated({
      principal_id,
      operations: [approverOperation(family)],
    });
  }
  // One draft by ADMIN that is already in force: a person who passes both
  // approval gates meets exactly the "already done" refusal behind them.
  const draft = {
    id: 'draft-1',
    drafted_by: ADMIN,
    channel: 'SMS',
    version: 1,
  };
  const answer =
    <T>(value: T) =>
    () =>
      Promise.resolve(value);
  Object.assign(data.db, {
    comm_audience_drafts: { findFirst: answer(draft) },
    comm_dispatch_audiences: {
      findFirst: ({ where }: { where: { draft_id?: string } }) =>
        Promise.resolve(where.draft_id ? { id: 'audience-1' } : null),
    },
    comm_quiet_hours_policy_drafts: { findFirst: answer(draft) },
    comm_quiet_hours_policies: {
      findFirst: ({ where }: { where: { channel?: string } }) =>
        Promise.resolve(
          where.channel ? { draft_id: draft.id, version: 1 } : null,
        ),
    },
  });
  return data;
}

async function resolved<T>(
  module: new () => unknown,
  token: new (...args: never[]) => T,
  family: string,
  data = school(family),
) {
  const moduleRef = await Test.createTestingModule({ imports: [module] })
    .overrideProvider(PrismaService)
    .useValue(data.prisma)
    .compile();
  const contextId = ContextIdFactory.create();
  moduleRef.registerRequestByContextId(
    { user: { tenant_id: TENANT } },
    contextId,
  );
  const provider = await moduleRef.resolve<T>(token, contextId, {
    strict: false,
  });
  return { moduleRef, provider };
}

/**
 * As `resolved`, and PERSON's nomination is withdrawn while the writer waits
 * for the school lock. A check that does not run on the writing transaction
 * takes no lock and never sees it.
 */
async function withdrawnBeforeTheWrite<T>(
  module: new () => unknown,
  token: new (...args: never[]) => T,
  family: string,
) {
  const data = school(family);
  data.db.$executeRaw.mockImplementation(() => {
    const rows = data.db.access_grants.rows;
    rows.splice(
      0,
      rows.length,
      ...rows.filter((row) => row.principal_id !== PERSON),
    );
    return Promise.resolve(1);
  });
  return resolved(module, token, family, data);
}

const dto = () => ({
  organization_id: SCHOOL,
  intent_id: randomUUID(),
  reason: 'Term notices',
});
const actor = (actorId: string) => ({ tenantId: TENANT, actorId });

describe('wave d: communication approver binding', () => {
  it('resolves both controllers from the modules as registered', async () => {
    for (const [module, controller] of [
      [CommAudienceModule, CommAudienceController],
      [CommQuietHoursPolicyModule, CommQuietHoursPolicyController],
    ] as const) {
      const app = await resolved<unknown>(
        module,
        controller,
        'communication.audience',
      );
      expect(app.provider).toBeInstanceOf(controller);
      await app.moduleRef.close();
    }
  });

  it('audience: admits the named approver, refuses the named drafter and anyone unnamed', async () => {
    const app = await resolved(
      CommAudienceModule,
      CommAudiencePublishService,
      'communication.audience',
    );
    const publish = (who: string) =>
      app.provider.publish(actor(who), randomUUID(), dto());
    // ADMIN drafted: named, and still refused as their own approver.
    await expect(publish(ADMIN)).rejects.toThrow('COMM_SELF_APPROVAL_REFUSED');
    await expect(publish(OTHER)).rejects.toThrow(
      'COMM_APPROVER_REQUIRED_INVITE_AND_NAME',
    );
    await expect(publish(PERSON)).rejects.toThrow(
      'COMM_AUDIENCE_ALREADY_PUBLISHED',
    );
    await app.moduleRef.close();
  });

  it('AC3 audience: a nomination withdrawn before the write refuses it', async () => {
    const app = await withdrawnBeforeTheWrite(
      CommAudienceModule,
      CommAudiencePublishService,
      'communication.audience',
    );
    await expect(
      app.provider.publish(actor(PERSON), randomUUID(), dto()),
    ).rejects.toThrow('COMM_APPROVER_REQUIRED_INVITE_AND_NAME');
    await app.moduleRef.close();
  });

  it('AC3 quiet hours: a nomination withdrawn before the write refuses it', async () => {
    const app = await withdrawnBeforeTheWrite(
      CommQuietHoursPolicyModule,
      CommQuietHoursSignService,
      'communication.quiet_hours',
    );
    await expect(
      app.provider.sign(actor(PERSON), randomUUID(), dto()),
    ).rejects.toThrow('COMM_APPROVER_REQUIRED_INVITE_AND_NAME');
    await app.moduleRef.close();
  });

  it('quiet hours: admits the named approver, refuses the named drafter and anyone unnamed', async () => {
    const app = await resolved(
      CommQuietHoursPolicyModule,
      CommQuietHoursSignService,
      'communication.quiet_hours',
    );
    const sign = (who: string) =>
      app.provider.sign(actor(who), randomUUID(), dto());
    await expect(sign(ADMIN)).rejects.toThrow('COMM_SELF_APPROVAL_REFUSED');
    await expect(sign(OTHER)).rejects.toThrow(
      'COMM_APPROVER_REQUIRED_INVITE_AND_NAME',
    );
    await expect(sign(PERSON)).rejects.toThrow(
      'COMM_QUIET_HOURS_ALREADY_SIGNED',
    );
    await app.moduleRef.close();
  });
});
