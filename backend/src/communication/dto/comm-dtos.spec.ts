import { plainToInstance } from 'class-transformer';
import { validate, ValidationError } from 'class-validator';
import { UpdateCommunicationSettingsDto } from './comm-settings.dto';
import { UpsertRolePermissionDto } from './comm-role-permission.dto';
import { ReviewApprovalDto, ApprovalDecision } from './comm-approval.dto';
import { SetupDefaultTemplatesDto } from './comm-templates.dto';
import { TrackDeliveryDto, UpdateBroadcastDto } from './comm-delivery.dto';

const UUID = '11111111-1111-4111-8111-111111111111';

function flatten(errors: ValidationError[]): string[] {
  return errors.flatMap((x) => [
    ...Object.keys(x.constraints ?? {}).map(() => x.property),
    ...flatten(x.children ?? []),
  ]);
}

async function errs<T extends object>(
  cls: new () => T,
  payload: Record<string, unknown>,
) {
  const dto = plainToInstance(cls, payload);
  const e = await validate(dto, {
    whitelist: true,
    forbidNonWhitelisted: true,
  });
  return flatten(e);
}

describe('UpdateCommunicationSettingsDto', () => {
  it('accepts both vocabularies + an (ignored) tenant_id', async () => {
    expect(
      await errs(UpdateCommunicationSettingsDto, {
        tenant_id: UUID,
        enable_sms: true,
        sms_enabled: false,
        require_approval: true,
        default_channel: 'email',
      }),
    ).toEqual([]);
  });
  it('rejects a non-boolean flag and a non-uuid tenant_id', async () => {
    expect(
      await errs(UpdateCommunicationSettingsDto, { enable_sms: 'yes' }),
    ).toContain('enable_sms');
    expect(
      await errs(UpdateCommunicationSettingsDto, { tenant_id: 'x' }),
    ).toContain('tenant_id');
  });
  it('rejects unknown fields', async () => {
    expect(
      (await errs(UpdateCommunicationSettingsDto, { evil: 1 })).length,
    ).toBeGreaterThan(0);
  });
});

describe('UpsertRolePermissionDto', () => {
  it('accepts a minimal + full payload', async () => {
    expect(await errs(UpsertRolePermissionDto, { role: 'teacher' })).toEqual(
      [],
    );
    expect(
      await errs(UpsertRolePermissionDto, {
        role: 'teacher',
        channel: 'email',
        can_send: true,
        can_broadcast: false,
        requires_approval: true,
        daily_limit: 50,
      }),
    ).toEqual([]);
  });
  it('requires role and bounds daily_limit', async () => {
    expect(await errs(UpsertRolePermissionDto, {})).toContain('role');
    expect(
      await errs(UpsertRolePermissionDto, { role: 'x', daily_limit: -1 }),
    ).toContain('daily_limit');
  });
});

describe('ReviewApprovalDto', () => {
  it('accepts approved/rejected (+reason)', async () => {
    expect(
      await errs(ReviewApprovalDto, { status: ApprovalDecision.APPROVED }),
    ).toEqual([]);
    expect(
      await errs(ReviewApprovalDto, {
        status: 'rejected',
        rejectionReason: 'no',
      }),
    ).toEqual([]);
  });
  it('rejects an unknown decision', async () => {
    expect(await errs(ReviewApprovalDto, { status: 'maybe' })).toContain(
      'status',
    );
  });
});

describe('SetupDefaultTemplatesDto', () => {
  it('validates nested templates', async () => {
    expect(
      await errs(SetupDefaultTemplatesDto, {
        templates: [
          {
            name: 'W',
            category: 'c',
            body: 'b',
            channel: ['email'],
            variables: ['n'],
          },
        ],
      }),
    ).toEqual([]);
  });
  it('rejects a template missing required fields', async () => {
    const e = await errs(SetupDefaultTemplatesDto, {
      templates: [{ name: 'W' }],
    });
    expect(e.length).toBeGreaterThan(0);
  });
});

describe('delivery DTOs', () => {
  it('TrackDeliveryDto requires a uuid messageId', async () => {
    expect(
      await errs(TrackDeliveryDto, { messageId: UUID, status: 'sent' }),
    ).toEqual([]);
    expect(await errs(TrackDeliveryDto, { messageId: 'x' })).toContain(
      'messageId',
    );
  });
  it('UpdateBroadcastDto bounds counters', async () => {
    expect(
      await errs(UpdateBroadcastDto, {
        sentCount: 5,
        deliveredCount: 3,
        failedCount: 0,
      }),
    ).toEqual([]);
    expect(await errs(UpdateBroadcastDto, { sentCount: -1 })).toContain(
      'sentCount',
    );
  });
});
