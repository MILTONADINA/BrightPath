import { Test } from '@nestjs/testing';
import { ErrorCode } from '../../common/errors/error-codes';
import type { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { acceptIdentityInvitation } from '../../identity/identity-invitation-accept.helper';
import { digestInvitationContact } from '../../identity/identity-invitation-token.helper';
import { UNCONFIGURED_INVITATION_PORTS } from '../../identity/identity-invitation.ports';
import { FirstSchoolInvitationSetup } from './first-school-invitation-setup.helper';

jest.mock('../../identity/identity-invitation-accept.helper', () => ({
  acceptIdentityInvitation: jest.fn(),
}));
const accept = jest.mocked(acceptIdentityInvitation);
const EMAIL = 'invitee@example.invalid';
const SUBJECT = '22222222-2222-4222-8222-222222222222';
const ID = '11111111-1111-4111-8111-111111111111';
const TENANT = '33333333-3333-4333-8333-333333333333';
const input = {
  token: 'a'.repeat(64),
  contactEmail: EMAIL,
  newPassword: 'test-password-1A!',
};
const saved = process.env.ENCRYPTION_KEY;
beforeEach(() => {
  process.env.ENCRYPTION_KEY = 'test-key-1';
  accept.mockReset();
});
afterEach(() => {
  if (saved === undefined) delete process.env.ENCRYPTION_KEY;
  else process.env.ENCRYPTION_KEY = saved;
});

async function fixture(
  options: {
    existing?: boolean;
    claimed?: boolean;
    created?: boolean;
    floorMs?: number;
  } = {},
) {
  const row: {
    id: string;
    tenant_id: string;
    state: string;
    purpose: string;
    expires_at: Date;
    intended_contact_digest: string;
    setup_claim_subject_id: string | null;
    consumed_by_subject: string | null;
  } = {
    id: ID,
    tenant_id: TENANT,
    state: 'pending',
    purpose: 'staff',
    expires_at: new Date('2099-01-01'),
    intended_contact_digest: digestInvitationContact(EMAIL),
    setup_claim_subject_id: options.claimed ? SUBJECT : null,
    consumed_by_subject: null,
  };
  let created = options.created ?? false;
  const findUnique = jest.fn().mockImplementation(async () => row);
  const findFirst = jest
    .fn()
    .mockImplementation(async (args: { where: { state?: string } }) =>
      args.where.state && args.where.state !== row.state ? null : row,
    );
  const updateMany = jest
    .fn()
    .mockImplementation(
      async (args: { data: { setup_claim_subject_id: string } }) => {
        row.setup_claim_subject_id = args.data.setup_claim_subject_id;
        return { count: 1 };
      },
    );
  const queryRaw = jest.fn().mockImplementation(async (query: Prisma.Sql) => {
    if (query.strings.join('').includes('WHERE id ='))
      return created ? [{ email: EMAIL }] : [];
    return options.existing ? [{ present: true }] : [];
  });
  const upsert = jest.fn().mockResolvedValue({});
  const audit = jest.fn().mockResolvedValue({});
  const module = await Test.createTestingModule({
    providers: [
      {
        provide: PrismaService,
        useValue: {
          identity_invitations: { findUnique, findFirst, updateMany },
          profiles: { upsert },
          access_grants: { findFirst: jest.fn().mockResolvedValue(null) },
          audit_logs: { create: audit },
          $queryRaw: queryRaw,
        },
      },
    ],
  }).compile();
  const createEmailPasswordSubject = jest
    .fn()
    .mockImplementation(async (args: { subjectId?: string }) => {
      expect(row.setup_claim_subject_id).toBe(args.subjectId);
      created = true;
      return { subjectId: args.subjectId ?? SUBJECT };
    });
  accept.mockImplementation(async (_deps, session) => {
    row.state = 'consumed';
    row.consumed_by_subject = session.subjectId;
    return { invitation_id: ID, grant_id: 'grant-1' };
  });
  const ceremony = new FirstSchoolInvitationSetup({
    prisma: module.get(PrismaService),
    provider: { createEmailPasswordSubject },
    ports: UNCONFIGURED_INVITATION_PORTS,
    now: () => Date.parse('2026-12-13'),
    floorMs: options.floorMs ?? 0,
  });
  return {
    ceremony,
    row,
    findUnique,
    findFirst,
    updateMany,
    queryRaw,
    upsert,
    audit,
    createEmailPasswordSubject,
  };
}

it('reserves the claim durably before provider creation, then completes row 11 without an authenticated accept call', async () => {
  const f = await fixture();
  await expect(f.ceremony.complete(input)).resolves.toBeUndefined();
  expect(f.updateMany).toHaveBeenCalledWith(
    expect.objectContaining({
      where: expect.objectContaining({
        id: ID,
        tenant_id: TENANT,
        state: 'pending',
        setup_claim_subject_id: null,
      }),
      data: {
        setup_claim_subject_id: f.row.setup_claim_subject_id,
        setup_claimed_at: new Date('2026-12-13'),
      },
    }),
  );
  expect(f.createEmailPasswordSubject).toHaveBeenCalledWith({
    email: EMAIL,
    password: input.newPassword,
    subjectId: f.row.setup_claim_subject_id,
  });
  expect(accept).toHaveBeenCalledWith(
    expect.anything(),
    {
      subjectId: f.row.setup_claim_subject_id,
      tenantId: null,
      verifiedEmail: EMAIL,
      now: new Date('2026-12-13'),
    },
    { token: input.token, intent_id: ID },
  );
  expect(f.row.state).toBe('consumed');
  await f.ceremony.complete(input);
  expect(accept).toHaveBeenCalledTimes(1);
  expect(f.createEmailPasswordSubject).toHaveBeenCalledTimes(1);
});

it('a retry after interrupted binding uses the recorded subject, not contact equality, and binds once', async () => {
  const f = await fixture();
  accept.mockRejectedValueOnce(new Error('interrupted binding'));
  await expect(f.ceremony.complete(input)).rejects.toMatchObject({
    code: ErrorCode.AUTH_CEREMONY_UNAVAILABLE,
  });
  expect(f.row.setup_claim_subject_id).not.toBeNull();
  await f.ceremony.complete(input);
  await f.ceremony.complete(input);
  expect(f.updateMany).toHaveBeenCalledTimes(1);
  expect(f.createEmailPasswordSubject).toHaveBeenCalledTimes(1);
  expect(f.row.state).toBe('consumed');
  expect(accept).toHaveBeenCalledTimes(2);
  expect(f.queryRaw.mock.calls[2][0].values).toContain(
    f.row.setup_claim_subject_id,
  );
});

it('pre-existing subjects are never bound, profiled or credentialed and answer identically to the created case', async () => {
  const f = await fixture({ existing: true });
  const existingAnswer = await f.ceremony.complete(input);
  expect(f.row.state).toBe('pending');
  expect(f.createEmailPasswordSubject).not.toHaveBeenCalled();
  expect(f.upsert).not.toHaveBeenCalled();
  expect(accept).not.toHaveBeenCalled();
  expect(f.audit).toHaveBeenCalledWith({
    data: expect.objectContaining({
      tenant_id: TENANT,
      resource_id: ID,
      changes: { reason_class: 'existing_subject_not_bound' },
    }),
  });
  const created = await fixture();
  expect(await created.ceremony.complete(input)).toBe(existingAnswer);
});

it('resumes an inherited recorded subject without creating or changing its credential', async () => {
  const f = await fixture({ claimed: true, created: true });
  await f.ceremony.complete(input);
  expect(f.updateMany).not.toHaveBeenCalled();
  expect(f.createEmailPasswordSubject).not.toHaveBeenCalled();
  expect(accept.mock.calls[0][1].subjectId).toBe(SUBJECT);
});

it('reconciles a lost provider creation response only by the recorded subject id', async () => {
  const f = await fixture({ claimed: true, created: true });
  f.queryRaw.mockResolvedValueOnce([]).mockResolvedValueOnce([]);
  f.createEmailPasswordSubject.mockRejectedValueOnce(
    new Error('lost response'),
  );
  await f.ceremony.complete(input);
  expect(accept).toHaveBeenCalledTimes(1);
  expect(f.queryRaw.mock.calls[2][0].values).toContain(SUBJECT);
});

it('does not bind an unrelated subject that wins a create race', async () => {
  const f = await fixture({ existing: true });
  f.queryRaw
    .mockResolvedValueOnce([])
    .mockResolvedValueOnce([])
    .mockResolvedValueOnce([]);
  f.createEmailPasswordSubject.mockRejectedValueOnce(
    new Error('duplicate contact'),
  );
  await f.ceremony.complete(input);
  expect(f.audit).toHaveBeenCalledTimes(1);
  expect(accept).not.toHaveBeenCalled();
  expect(f.upsert).not.toHaveBeenCalled();
});

it.each(['revoked', 'consumed'])(
  'refuses %s or foreign claims without any credential or grant effect',
  async (state) => {
    const f = await fixture();
    f.row.state = state;
    await expect(f.ceremony.complete(input)).rejects.toThrow();
    expect(f.createEmailPasswordSubject).not.toHaveBeenCalled();
    expect(accept).not.toHaveBeenCalled();
  },
);

it('refuses unknown, expired, wrong-contact, guardian and malformed claims', async () => {
  const f = await fixture();
  f.findUnique.mockResolvedValueOnce(null);
  await expect(f.ceremony.complete(input)).rejects.toThrow();
  f.row.expires_at = new Date('2000-01-01');
  await expect(f.ceremony.complete(input)).rejects.toThrow();
  f.row.expires_at = new Date('2099-01-01');
  await expect(
    f.ceremony.complete({ ...input, contactEmail: 'other@example.invalid' }),
  ).rejects.toThrow();
  f.row.purpose = 'guardian';
  await expect(f.ceremony.complete(input)).rejects.toThrow();
  await expect(
    f.ceremony.complete({ ...input, token: 'test-token-1' }),
  ).rejects.toThrow();
  await expect(
    f.ceremony.complete({ ...input, newPassword: 'short' }),
  ).rejects.toThrow();
  expect(accept).not.toHaveBeenCalled();
});

it('uses the same success floor for existing and created accounts', async () => {
  for (const existing of [true, false]) {
    const f = await fixture({ existing, floorMs: 20 });
    const start = performance.now();
    await f.ceremony.complete(input);
    expect(performance.now() - start).toBeGreaterThanOrEqual(19);
  }
});

it('a lost reservation CAS resumes the recorded winner, or refuses if the invitation is no longer pending', async () => {
  const winner = await fixture();
  winner.updateMany.mockImplementationOnce(async () => {
    winner.row.setup_claim_subject_id = SUBJECT;
    return { count: 0 };
  });
  await winner.ceremony.complete(input);
  expect(accept.mock.calls[0][1].subjectId).toBe(SUBJECT);
  const lost = await fixture();
  lost.updateMany.mockResolvedValueOnce({ count: 0 });
  lost.findFirst.mockResolvedValueOnce(null);
  await expect(lost.ceremony.complete(input)).rejects.toMatchObject({
    code: ErrorCode.AUTH_CEREMONY_LINK_INVALID,
  });
  expect(lost.createEmailPasswordSubject).not.toHaveBeenCalled();
});

it('reconciles an acceptance that another caller already committed without a second grant or credential change', async () => {
  const f = await fixture({ claimed: true, created: true });
  accept.mockImplementationOnce(async () => {
    f.row.state = 'consumed';
    f.row.consumed_by_subject = SUBJECT;
    throw new Error('lost completion response');
  });
  await expect(f.ceremony.complete(input)).resolves.toBeUndefined();
  expect(f.findFirst).toHaveBeenCalledWith({
    where: {
      id: ID,
      tenant_id: TENANT,
      state: 'consumed',
      consumed_by_subject: SUBJECT,
    },
    select: { id: true },
  });
  await f.ceremony.complete(input);
  expect(accept).toHaveBeenCalledTimes(1);
  expect(f.createEmailPasswordSubject).not.toHaveBeenCalled();
});

it('fails closed on storage failure, a foreign confirmed subject or a provider that substitutes its reserved id', async () => {
  const storage = await fixture();
  storage.findUnique.mockRejectedValueOnce(
    new Error('private storage failure'),
  );
  await expect(storage.ceremony.complete(input)).rejects.toMatchObject({
    code: ErrorCode.AUTH_CEREMONY_UNAVAILABLE,
  });
  const foreign = await fixture({ claimed: true, created: true });
  foreign.queryRaw.mockResolvedValueOnce([
    { email: 'foreign@example.invalid' },
  ]);
  await expect(foreign.ceremony.complete(input)).rejects.toMatchObject({
    code: ErrorCode.AUTH_CEREMONY_LINK_INVALID,
  });
  expect(foreign.upsert).not.toHaveBeenCalled();
  const substituted = await fixture();
  substituted.createEmailPasswordSubject.mockResolvedValueOnce({
    subjectId: SUBJECT,
  });
  await expect(substituted.ceremony.complete(input)).rejects.toMatchObject({
    code: ErrorCode.AUTH_CEREMONY_UNAVAILABLE,
  });
  expect(substituted.upsert).not.toHaveBeenCalled();
});
