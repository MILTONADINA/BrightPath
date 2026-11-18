import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
} from '@nestjs/common';
import { CommunicationPreviewCheckService } from './communication-preview-check.service';
import { CommunicationPreviewCheckController } from './communication-preview-check.controller';
import { CreatePreviewCheckDto } from './dto/communication-preview-check.dto';
import {
  EMAIL_PREVIEW_CHARS,
  SENSITIVE_PREVIEW_CATEGORIES,
} from './communication-preview-minimisation.helper';
import { assertOrganizationAccessibleToActor } from '../common/organization-tenant-guard';

/**
 * features/feature-09 FR-002 and FR-017 (BP-COMMS-EMAIL-DISCLOSURE-001,
 * BP-COMMS-SMS-DISCLOSURE-001). The preview-minimisation constants are wired
 * through CommunicationPreviewCheckService and its route, driven here with a
 * mocked Prisma client whose transaction runs on the same mock.
 */

jest.mock('../common/organization-tenant-guard', () => ({
  assertOrganizationAccessibleToActor: jest.fn(),
}));

const TENANT = '11111111-1111-4111-8111-111111111111';
const SCHOOL = '22222222-2222-4222-8222-222222222222';
const OTHER_SCHOOL = '33333333-3333-4333-8333-333333333333';
const USER = '44444444-4444-4444-8444-444444444444';
const INTENT = '55555555-5555-4555-8555-555555555555';

type Row = Record<string, unknown>;

function buildHarness() {
  const rows: Row[] = [];
  const prisma = {
    $transaction: jest.fn(async (cb: (tx: unknown) => unknown) => cb(prisma)),
    communication_preview_checks: {
      findFirst: jest.fn(
        async (args: { where: { tenant_id: string; intent_id: string } }) =>
          rows.find(
            (r) =>
              r.tenant_id === args.where.tenant_id &&
              r.intent_id === args.where.intent_id,
          ) ?? null,
      ),
      create: jest.fn(async (args: { data: Row }) => {
        const row = { id: `pc-${rows.length + 1}`, ...args.data };
        rows.push(row);
        return row;
      }),
    },
  };
  const audit = { logAwait: jest.fn().mockResolvedValue(undefined) };
  const service = new CommunicationPreviewCheckService(
    prisma as never,
    audit as never,
  );
  return { rows, prisma, audit, service };
}

function dto(
  overrides: Partial<CreatePreviewCheckDto> = {},
): CreatePreviewCheckDto {
  return {
    intent_id: INTENT,
    organization_id: SCHOOL,
    channel: 'sms',
    body: 'Parents meeting on Friday at 9am.',
    ...overrides,
  } as CreatePreviewCheckDto;
}

describe('communication-preview-minimisation.helper:SENSITIVE_PREVIEW_CATEGORIES', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (assertOrganizationAccessibleToActor as jest.Mock).mockResolvedValue(
      undefined,
    );
  });

  it('refuses an SMS whose body names a sensitive category and records category names only', async () => {
    const { rows, service, audit } = buildHarness();
    const result = await service.recordCheck(
      TENANT,
      USER,
      dto({ body: 'Reminder: your school fees are overdue, please pay.' }),
    );

    expect(result.decision).toBe('refused');
    expect(result.categories).toEqual(['debt']);
    expect(result.replayed).toBe(false);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      tenant_id: TENANT,
      organization_id: SCHOOL,
      decision: 'refused',
      categories: ['debt'],
      actor_id: USER,
    });
    // The submitted text is never persisted.
    expect(JSON.stringify(rows[0])).not.toContain('overdue');
    // The audit row is written inside the same transaction as the decision.
    expect(audit.logAwait).toHaveBeenCalledWith(
      expect.objectContaining({
        tenantId: TENANT,
        userId: USER,
        resourceType: 'CommunicationPreviewCheck',
        schoolId: SCHOOL,
        changes: { channel: 'sms', decision: 'refused', categories: ['debt'] },
      }),
      expect.objectContaining({ tx: expect.any(Object) }),
    );
  });

  it('exposes every sensitive category the gate evaluates', async () => {
    const { service } = buildHarness();
    const result = await service.recordCheck(TENANT, USER, dto());
    expect(result.checked_categories).toEqual([
      ...SENSITIVE_PREVIEW_CATEGORIES,
    ]);
    expect(result.checked_categories).toEqual(
      expect.arrayContaining([
        'debt',
        'absence',
        'health',
        'conduct',
        'credential',
      ]),
    );
  });

  it('allows a benign SMS body and records no categories', async () => {
    const { rows, service } = buildHarness();
    const result = await service.recordCheck(TENANT, USER, dto());
    expect(result).toMatchObject({ decision: 'allowed', categories: [] });
    expect(rows[0]).toMatchObject({ decision: 'allowed', categories: [] });
  });

  it('refuses a credential-bearing email subject', async () => {
    const { service } = buildHarness();
    const result = await service.recordCheck(
      TENANT,
      USER,
      dto({ channel: 'email', subject: 'Your one-time code', body: 'Hello.' }),
    );
    expect(result.decision).toBe('refused');
    expect(result.categories).toEqual(['credential']);
  });

  it('returns the committed decision on replay of the same intent and refuses a changed payload', async () => {
    const { rows, prisma, service } = buildHarness();
    const first = await service.recordCheck(TENANT, USER, dto());
    const replay = await service.recordCheck(TENANT, USER, dto());
    expect(replay).toMatchObject({ id: first.id, replayed: true });
    expect(rows).toHaveLength(1);
    expect(prisma.communication_preview_checks.create).toHaveBeenCalledTimes(1);

    await expect(
      service.recordCheck(TENANT, USER, dto({ body: 'A different message.' })),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(rows).toHaveLength(1);
  });

  it('refuses before any write when the caller holds no authority in the school', async () => {
    (assertOrganizationAccessibleToActor as jest.Mock).mockRejectedValueOnce(
      new ForbiddenException('not scoped'),
    );
    const { rows, prisma, service } = buildHarness();
    await expect(
      service.recordCheck(TENANT, USER, dto({ organization_id: OTHER_SCHOOL })),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.$transaction).not.toHaveBeenCalled();
    expect(rows).toHaveLength(0);
  });

  it('routes the request through the controller with tenant and actor from the verified session', async () => {
    const { service } = buildHarness();
    const spy = jest.spyOn(service, 'recordCheck');
    const controller = new CommunicationPreviewCheckController(service);
    const req = {
      user: { sub: USER, tenant_id: TENANT },
    } as never;
    const result = await controller.recordCheck(req, dto());
    expect(spy).toHaveBeenCalledWith(TENANT, USER, dto());
    expect(result.decision).toBe('allowed');
  });
});

describe('communication-preview-minimisation.helper:EMAIL_PREVIEW_CHARS', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (assertOrganizationAccessibleToActor as jest.Mock).mockResolvedValue(
      undefined,
    );
  });

  it(`only the first ${EMAIL_PREVIEW_CHARS} body characters are previewed, so detail beyond the cut is not refused`, async () => {
    const { rows, service } = buildHarness();
    const subject = 'Term update';
    const filler = 'a'.repeat(EMAIL_PREVIEW_CHARS);
    const result = await service.recordCheck(
      TENANT,
      USER,
      dto({
        channel: 'email',
        subject,
        body: `${filler} Your child has been suspended from school.`,
      }),
    );
    expect(result.decision).toBe('allowed');
    expect(result.preview_chars).toBe(subject.length + 1 + EMAIL_PREVIEW_CHARS);
    expect(rows[0]).toMatchObject({
      preview_chars: subject.length + 1 + EMAIL_PREVIEW_CHARS,
    });
  });

  it(`refuses detail that falls inside the first ${EMAIL_PREVIEW_CHARS} body characters`, async () => {
    const { service } = buildHarness();
    const result = await service.recordCheck(
      TENANT,
      USER,
      dto({
        channel: 'email',
        subject: 'Update',
        body: 'Your child has been suspended from school. Please call us.',
      }),
    );
    expect(result.decision).toBe('refused');
    expect(result.categories).toEqual(['conduct']);
  });

  it('records the visible length of a short email body in full', async () => {
    const { service } = buildHarness();
    const body = 'Sports day moves to Saturday.';
    const result = await service.recordCheck(
      TENANT,
      USER,
      dto({ channel: 'email', subject: 'Sports', body }),
    );
    expect(result.preview_chars).toBe('Sports'.length + 1 + body.length);
  });

  it('rejects an email check with no subject before any write', async () => {
    const { prisma, service } = buildHarness();
    await expect(
      service.recordCheck(
        TENANT,
        USER,
        dto({ channel: 'email', subject: undefined }),
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });
});
