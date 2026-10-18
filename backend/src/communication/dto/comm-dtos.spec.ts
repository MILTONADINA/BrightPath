import { plainToInstance } from 'class-transformer';
import { validate, ValidationError } from 'class-validator';
import { UpdateCommunicationSettingsDto } from './comm-settings.dto';
import { UpsertRolePermissionDto } from './comm-role-permission.dto';
import { ReviewApprovalDto, ApprovalDecision } from './comm-approval.dto';
import { SetupDefaultTemplatesDto } from './comm-templates.dto';
import { CommCreateBroadcastDto } from './comm-broadcast.dto';
import { CommunicationCreateMessageDto } from './create-message.dto';
import { RecipientType, SendEmailDto } from './communications.dto';
import { DeliveryRecipientListQueryDto } from './communication-list-query.dto';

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

  // R36-02: setupDefaults runs one awaited prisma.communication_templates.create
  // per element (uncapped fan-out). templates must be capped at 100.
  const validTemplate = (i: number) => ({
    name: `T-${i}`,
    category: 'c',
    body: 'b',
    channel: ['email'],
    variables: ['n'],
  });
  it('accepts exactly 100 templates (boundary)', async () => {
    expect(
      await errs(SetupDefaultTemplatesDto, {
        templates: Array.from({ length: 100 }, (_, i) => validTemplate(i)),
      }),
    ).toEqual([]);
  });
  it('rejects more than 100 templates (@ArrayMaxSize)', async () => {
    expect(
      await errs(SetupDefaultTemplatesDto, {
        templates: Array.from({ length: 101 }, (_, i) => validTemplate(i)),
      }),
    ).toContain('templates');
  });
  // R36-02: each template's channel/variables are written verbatim — cap at 20.
  it('rejects more than 20 channels or variables on a template', async () => {
    expect(
      await errs(SetupDefaultTemplatesDto, {
        templates: [
          {
            ...validTemplate(0),
            channel: Array.from({ length: 21 }, () => 'email'),
          },
        ],
      }),
    ).toContain('channel');
    expect(
      await errs(SetupDefaultTemplatesDto, {
        templates: [
          {
            ...validTemplate(0),
            variables: Array.from({ length: 21 }, (_, i) => `v${i}`),
          },
        ],
      }),
    ).toContain('variables');
  });
});

describe('CommCreateBroadcastDto', () => {
  it('accepts a minimal broadcast and an in-bounds filter_ids', async () => {
    expect(
      await errs(CommCreateBroadcastDto, {
        message: 'School closes early today.',
        recipient_type: 'role',
        filter_ids: ['teacher', 'parent'],
      }),
    ).toEqual([]);
  });
  // R10-10: filter_ids drives the broadcast fan-out (one delivery promise per
  // resolved recipient). It must be capped — mirror the bulk-notification cap.
  it('rejects more than 100 filter_ids (@ArrayMaxSize)', async () => {
    const ids = Array.from({ length: 101 }, (_, i) => `r-${i}`);
    expect(
      await errs(CommCreateBroadcastDto, {
        message: 'hi',
        recipient_type: 'role',
        filter_ids: ids,
      }),
    ).toContain('filter_ids');
  });
  it('accepts exactly 100 filter_ids (boundary)', async () => {
    const ids = Array.from({ length: 100 }, (_, i) => `r-${i}`);
    expect(
      await errs(CommCreateBroadcastDto, {
        message: 'hi',
        recipient_type: 'role',
        filter_ids: ids,
      }),
    ).toEqual([]);
  });
  it('rejects a non-string / over-long filter_ids element', async () => {
    expect(
      await errs(CommCreateBroadcastDto, {
        message: 'hi',
        recipient_type: 'individual',
        filter_ids: [123],
      }),
    ).toContain('filter_ids');
    expect(
      await errs(CommCreateBroadcastDto, {
        message: 'hi',
        recipient_type: 'individual',
        filter_ids: ['a'.repeat(101)],
      }),
    ).toContain('filter_ids');
  });
});

describe('CommunicationCreateMessageDto', () => {
  const rid = (i: number) =>
    `11111111-1111-4111-8111-${i.toString().padStart(12, '0')}`;
  // R10-10-sib: recipients fans into message_recipients.createMany — same cap.
  it('accepts up to 100 recipient UUIDs', async () => {
    const recipients = Array.from({ length: 100 }, (_, i) => rid(i));
    expect(
      await errs(CommunicationCreateMessageDto, {
        subject: 's',
        body: 'b',
        recipients,
        recipient_type: 'individual',
      }),
    ).toEqual([]);
  });
  it('rejects more than 100 recipients (@ArrayMaxSize)', async () => {
    const recipients = Array.from({ length: 101 }, (_, i) => rid(i));
    expect(
      await errs(CommunicationCreateMessageDto, {
        subject: 's',
        body: 'b',
        recipients,
        recipient_type: 'individual',
      }),
    ).toContain('recipients');
  });
  // R10-DTO-uuid: a malformed id would reach a @db.Uuid `in` filter and make
  // Prisma throw 'Malformed UUID' → HTTP 500. @IsUUID('all') 400s it here.
  it('rejects malformed recipient ids (@IsUUID) before they reach Prisma', async () => {
    expect(
      await errs(CommunicationCreateMessageDto, {
        subject: 's',
        body: 'b',
        recipients: ['not-a-uuid'],
        recipient_type: 'individual',
      }),
    ).toContain('recipients');
  });
});

describe('SendEmailDto', () => {
  it('accepts an authoritative recipient identity and bounded content', async () => {
    expect(
      await errs(SendEmailDto, {
        recipient_id: UUID,
        recipient_type: RecipientType.PARENT,
        subject: 'Fee notice',
        htmlContent: '<p>Your invoice is ready.</p>',
        textContent: 'Your invoice is ready.',
      }),
    ).toEqual([]);
  });

  it('rejects client-supplied addresses and malformed recipient identities', async () => {
    const errors = await errs(SendEmailDto, {
      to: 'arbitrary@example.test',
      recipient_id: 'not-a-uuid',
      recipient_type: 'outsider',
      subject: 'Subject',
      htmlContent: '<p>Body</p>',
    });
    expect(errors).toEqual(
      expect.arrayContaining(['to', 'recipient_id', 'recipient_type']),
    );
  });
});

describe('DeliveryRecipientListQueryDto', () => {
  it('accepts supported delivery channels and rejects recipient categories', async () => {
    expect(
      await errs(DeliveryRecipientListQueryDto, { channel: 'whatsapp' }),
    ).toEqual([]);
    expect(
      await errs(DeliveryRecipientListQueryDto, { channel: 'parent' }),
    ).toContain('channel');
  });
});
