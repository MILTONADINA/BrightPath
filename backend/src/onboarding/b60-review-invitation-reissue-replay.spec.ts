import { Test } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service';
import { EmailService } from '../communication/email/email.service';
import { ErrorCode } from '../common/errors/error-codes';
import { matches, Row } from '../common/testing/in-memory-where';
import { InvitationReissueService } from './invitation-reissue.service';
import { RedirectAllowlistService } from '../common/security-content/redirect-allowlist.service';
import {
  ACTOR,
  BASE_VERSION,
  INTENT,
  INVITATION,
  SCHOOL,
  TENANT,
  UPDATED_AT,
  actor,
  pendingInvitation,
  revokeBody,
} from './invitation-revoke.spec-helper';

// INV-CONC-008 / INV-VERIFY-013: the shared interceptor's principal/school
// fingerprint is not the only replay path. Reissue also accepts a body intent
// without an Idempotency-Key header. SEC-022 already tracks revoke; this is
// its reissue sibling (same persisted invitation_revocations table).
const NEW_ID = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const OTHER_SCHOOL = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
const OTHER_ACTOR = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';
const OTHER_INVITATION = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee';

type Options = {
  school?: string;
  factActor?: string;
  hasReplay?: boolean;
  role?: string;
  unrelatedSchoolRole?: boolean;
  status?: string;
};
async function build(options: Options = {}) {
  const invitations: Row[] = [
    pendingInvitation({ status: options.status ?? 'pending' }),
    pendingInvitation({ id: OTHER_INVITATION, organization_id: OTHER_SCHOOL }),
    {
      id: NEW_ID,
      tenant_id: TENANT,
      organization_id: SCHOOL,
      expires_at: new Date(Date.now() + 3600000),
      updated_at: UPDATED_AT,
    },
  ];
  const facts: Row[] =
    options.hasReplay === false
      ? []
      : [
          {
            tenant_id: TENANT,
            organization_id: SCHOOL,
            intent_id: INTENT,
            invitation_id: INVITATION,
            actor_id: options.factActor ?? ACTOR,
            reason_class: revokeBody.reason_class,
            base_version: BASE_VERSION,
            reissued_invitation_id: NEW_ID,
          },
        ];
  const roles: Row[] = [
    {
      user_id: ACTOR,
      tenant_id: TENANT,
      organization_id: options.school ?? SCHOOL,
      role: options.role ?? 'admin',
    },
  ];
  if (options.unrelatedSchoolRole) {
    roles.push({
      user_id: ACTOR,
      tenant_id: TENANT,
      organization_id: SCHOOL,
      role: 'parent',
    });
  }
  const db = {
    user_roles: {
      findMany: jest.fn(async ({ where }: { where: Row }) =>
        roles.filter((row) => matches(row, where)),
      ),
    },
    invitation_revocations: {
      findFirst: jest.fn(
        async ({ where }: { where: Row }) =>
          facts.find((row) => matches(row, where)) ?? null,
      ),
    },
    user_invitations_v2: {
      findFirst: jest.fn(
        async ({ where }: { where: Row }) =>
          invitations.find((row) => matches(row, where)) ?? null,
      ),
    },
    $transaction: jest.fn(),
  };
  const sendEmail = jest.fn();
  const moduleRef = await Test.createTestingModule({
    providers: [
      InvitationReissueService,
      { provide: PrismaService, useValue: db },
      { provide: EmailService, useValue: { sendEmail } },
      { provide: ConfigService, useValue: {} },
      { provide: RedirectAllowlistService, useValue: {} },
    ],
  }).compile();
  return { service: moduleRef.get(InvitationReissueService), db, sendEmail };
}

describe('B60-R4 invitation reissue replay revalidates current school authority', () => {
  it('B60-R4: an admin moved to school B must not recover the school-A reissue outcome', async () => {
    const { service, db, sendEmail } = await build({ school: OTHER_SCHOOL });
    await expect(
      service.reissue(actor, INVITATION, revokeBody),
    ).rejects.toMatchObject({
      code: ErrorCode.RESOURCE_NOT_FOUND,
    });
    expect(db.$transaction).not.toHaveBeenCalled();
    expect(sendEmail).not.toHaveBeenCalled();
  });

  it('B60-R4: a foreign-school intent must not become a conflict/existence oracle for another actor', async () => {
    const { service } = await build({
      school: OTHER_SCHOOL,
      factActor: OTHER_ACTOR,
    });
    await expect(
      service.reissue(actor, INVITATION, revokeBody),
    ).rejects.toMatchObject({
      code: ErrorCode.RESOURCE_NOT_FOUND,
    });
  });

  it('B60-R4 control: a fresh school-B call already hides the school-A invitation', async () => {
    const { service, db } = await build({
      school: OTHER_SCHOOL,
      hasReplay: false,
    });
    await expect(
      service.reissue(actor, INVITATION, revokeBody),
    ).rejects.toMatchObject({
      code: ErrorCode.RESOURCE_NOT_FOUND,
    });
    expect(db.$transaction).not.toHaveBeenCalled();
  });

  it('B60-R4: an authorized local target cannot expose an intent bound to a foreign-school invitation', async () => {
    const { service, db, sendEmail } = await build({ school: OTHER_SCHOOL });
    await expect(
      service.reissue(actor, OTHER_INVITATION, revokeBody),
    ).rejects.toMatchObject({
      code: ErrorCode.RESOURCE_NOT_FOUND,
    });
    expect(db.$transaction).not.toHaveBeenCalled();
    expect(sendEmail).not.toHaveBeenCalled();
  });

  it.each([
    { role: 'teacher' },
    { school: OTHER_SCHOOL, unrelatedSchoolRole: true },
  ])(
    'B60-R4: replay cannot use lost authority or an unrelated role row: %j',
    async (options) => {
      const { service, db, sendEmail } = await build(options);
      await expect(
        service.reissue(actor, INVITATION, revokeBody),
      ).rejects.toMatchObject({
        code: ErrorCode.RESOURCE_NOT_FOUND,
      });
      expect(db.invitation_revocations.findFirst).not.toHaveBeenCalled();
      expect(db.$transaction).not.toHaveBeenCalled();
      expect(sendEmail).not.toHaveBeenCalled();
    },
  );

  it('B60-R4 control: an authorized replay survives the original row becoming revoked', async () => {
    const { service, db, sendEmail } = await build({ status: 'revoked' });
    await expect(
      service.reissue(actor, INVITATION, revokeBody),
    ).resolves.toMatchObject({
      invitation_id: NEW_ID,
    });
    expect(db.user_roles.findMany).toHaveBeenCalled();
    expect(db.$transaction).not.toHaveBeenCalled();
    expect(sendEmail).not.toHaveBeenCalled();
  });

  it('B60-R4 control: an unchanged in-school caller can recover its own outcome without delivery', async () => {
    const { service, db, sendEmail } = await build();
    await expect(
      service.reissue(actor, INVITATION, revokeBody),
    ).resolves.toMatchObject({
      invitation_id: NEW_ID,
      replaced_invitation_id: INVITATION,
      delivery_confirmed: null,
    });
    expect(db.$transaction).not.toHaveBeenCalled();
    expect(sendEmail).not.toHaveBeenCalled();
  });
});
