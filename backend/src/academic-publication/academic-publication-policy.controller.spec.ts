jest.mock('./academic-publication-policy-actor.helper', () => ({
  admitAcademicPolicy: jest.fn(),
}));

import { ForbiddenException } from '@nestjs/common';
import type { AcademicPublicationRequest } from './academic-publication-actor.helper';
import { admitAcademicPolicy } from './academic-publication-policy-actor.helper';
import { AcademicPublicationPolicyController } from './academic-publication-policy.controller';
import { AcademicPublicationPolicyService } from './academic-publication-policy.service';
import type { AcademicPublicationPolicyDraftDto } from './dto/academic-publication-policy.dto';
import { PrismaService } from '../prisma/prisma.service';

const ACTOR = {
  tenantId: 'tenant-1',
  organizationId: 'school-1',
  actorId: 'admin-1',
};
const SCHOOL_POLICY = '6b1e2f3a-0000-4000-8000-00000000a001';
const KEY = '6b1e2f3a-0000-4000-8000-00000000b001';
const HEADERS = { 'idempotency-key': KEY };

function setup(
  serviceAnswers: { template?: unknown; draft?: unknown; sign?: unknown } = {},
) {
  const policies = Object.assign(
    Object.create(AcademicPublicationPolicyService.prototype),
    {
      template: jest.fn().mockReturnValue(serviceAnswers.template ?? { v: 1 }),
      draft: jest.fn().mockResolvedValue(serviceAnswers.draft ?? { id: 'd1' }),
      sign: jest.fn().mockResolvedValue(serviceAnswers.sign ?? { id: 's1' }),
      current: jest.fn().mockResolvedValue({ policy: null }),
      pendingDraft: jest.fn().mockResolvedValue({ draft: null }),
    },
  );
  const prisma = Object.create(PrismaService.prototype);
  const req: AcademicPublicationRequest = Object.create(null);
  return {
    policies,
    prisma,
    req,
    ctl: new AcademicPublicationPolicyController(prisma, policies),
  };
}

describe('AcademicPublicationPolicyController', () => {
  beforeEach(() => {
    jest.mocked(admitAcademicPolicy).mockReset();
    jest.mocked(admitAcademicPolicy).mockResolvedValue(ACTOR);
  });

  it('serves the v1 template only after the school policy admission', async () => {
    const t = setup({ template: { prefill: 'v1' } });

    await expect(t.ctl.template(t.req)).resolves.toEqual({ prefill: 'v1' });
    expect(admitAcademicPolicy).toHaveBeenCalledWith(t.prisma, t.req);
    expect(t.policies.template).toHaveBeenCalledTimes(1);
  });

  it('reads current policy only for the admitted actor', async () => {
    const t = setup();
    await expect(t.ctl.current(t.req)).resolves.toEqual({ policy: null });
    expect(admitAcademicPolicy).toHaveBeenCalledWith(t.prisma, t.req);
    expect(t.policies.current).toHaveBeenCalledWith(ACTOR);
  });

  it('records a draft for the admitted school actor and the submitted body', async () => {
    const t = setup({ draft: { id: 'draft-9' } });
    const dto: AcademicPublicationPolicyDraftDto = Object.assign(
      Object.create(null),
      { moderation_required: false },
    );

    await expect(t.ctl.draft(t.req, dto, HEADERS)).resolves.toEqual({
      id: 'draft-9',
    });
    expect(t.policies.draft).toHaveBeenCalledWith(ACTOR, dto, KEY);
  });

  it('signs the named draft for the admitted school actor', async () => {
    const t = setup({ sign: { id: 'signed-1' } });

    await expect(
      t.ctl.sign(t.req, SCHOOL_POLICY, { 'x-idempotency-key': KEY }),
    ).resolves.toEqual({ id: 'signed-1' });
    expect(t.policies.sign).toHaveBeenCalledWith(ACTOR, SCHOOL_POLICY, KEY);
  });

  it('reads the pending draft only for the admitted actor', async () => {
    const t = setup();
    await expect(t.ctl.pending(t.req)).resolves.toEqual({ draft: null });
    expect(t.policies.pendingDraft).toHaveBeenCalledWith(ACTOR);
  });

  it.each([
    ['no key', {}],
    ['a key that is not a UUID', { 'idempotency-key': 'retry-1' }],
  ])('refuses draft and sign with %s', async (_label, headers) => {
    const t = setup();
    const dto: AcademicPublicationPolicyDraftDto = Object.create(null);
    const refusal = { status: 400, code: 'IDEMPOTENCY_KEY_REQUIRED' };
    await expect(t.ctl.draft(t.req, dto, headers)).rejects.toMatchObject(
      refusal,
    );
    await expect(
      t.ctl.sign(t.req, SCHOOL_POLICY, headers),
    ).rejects.toMatchObject(refusal);
    expect(t.policies.draft).not.toHaveBeenCalled();
    expect(t.policies.sign).not.toHaveBeenCalled();
  });

  it('refuses every policy operation before the service when admission is denied', async () => {
    const t = setup();
    const denied = new ForbiddenException();
    jest.mocked(admitAcademicPolicy).mockRejectedValue(denied);
    const dto: AcademicPublicationPolicyDraftDto = Object.assign(
      Object.create(null),
      { moderation_required: false },
    );

    await expect(t.ctl.template(t.req)).rejects.toBe(denied);
    await expect(t.ctl.current(t.req)).rejects.toBe(denied);
    await expect(t.ctl.draft(t.req, dto, HEADERS)).rejects.toBe(denied);
    await expect(t.ctl.sign(t.req, SCHOOL_POLICY, HEADERS)).rejects.toBe(
      denied,
    );
    await expect(t.ctl.pending(t.req)).rejects.toBe(denied);
    expect(t.policies.pendingDraft).not.toHaveBeenCalled();
    expect(t.policies.template).not.toHaveBeenCalled();
    expect(t.policies.current).not.toHaveBeenCalled();
    expect(t.policies.draft).not.toHaveBeenCalled();
    expect(t.policies.sign).not.toHaveBeenCalled();
  });
});
