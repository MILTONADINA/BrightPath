import { CohortSectionLinkService } from './cohort-section-link.service';
import { prismaDouble } from './enrolment-read-fake.spec-helper';
import {
  RefusingSectionLinkApprovers,
  SectionLinkApprovers,
} from './section-link-approvers.port';

jest.mock('../enrolment-create/enrolment-grant-scope.helper', () => ({
  enrolmentGrantScope: jest.fn(async () => ({
    tenantWide: false,
    organizationIds: ['o1'],
  })),
}));

// The grant and second factor read inside the writing transaction has its own
// real-database proof (cohort-section-link.round3.repo-contract.test.ts).
jest.mock('./section-link-authority.helper', () => ({
  ...jest.requireActual('./section-link-authority.helper'),
  assertEnrolmentWriteAuthority: jest.fn(),
  assertFactorStillHeld: jest.fn(),
}));

const draft = {
  organizationId: 'o1',
  cohortVersionId: 'c1',
  classSectionId: 's1',
  intentId: 'intent-d',
};
const publish = {
  organizationId: 'o1',
  linkId: 'link-1',
  intentId: 'intent-p',
};
const actor = (actorId: string) => ({
  tenantId: 't1',
  actorId,
  sessionId: 'session',
});

function harness(named = true) {
  const links = {
    findFirst: jest.fn(),
    create: jest.fn(async ({ data }) => data),
    updateMany: jest.fn(),
    count: jest.fn().mockResolvedValue(0),
    update: jest.fn(async ({ data }) => data),
  };
  const prisma = {
    cohort_section_link_intents: {
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest.fn(),
    },
    academic_cohort_versions: {
      findFirst: jest.fn().mockResolvedValue({ id: 'c1' }),
    },
    cohort_section_link_versions: links,
    $executeRaw: jest.fn(),
    $transaction: jest.fn(),
  };
  prisma.$transaction.mockImplementation(
    async (work: (tx: typeof prisma) => unknown) => work(prisma),
  );
  class Approvers extends SectionLinkApprovers {
    isNamedApprover = jest.fn().mockResolvedValue(named);
  }
  const approvers = new Approvers();
  const service = new CohortSectionLinkService(prismaDouble(prisma), approvers);
  return { service, prisma, links, approvers };
}

const targetError = new Error('enrolment.section_link_target_invalid');

describe('FR-013 CohortSectionLinkService', () => {
  it('AC1 drafts the next version for the school', async () => {
    const h = harness();
    // No open draft of this pair; the newest version of the cohort is 2.
    h.links.findFirst.mockImplementation(
      async ({ where }: { where: { status?: string } }) =>
        where.status === 'draft' ? null : { version_no: 2 },
    );
    await expect(h.service.draft(actor('a1'), draft)).resolves.toMatchObject({
      tenant_id: 't1',
      organization_id: 'o1',
      version_no: 3,
      status: 'draft',
      drafted_by: 'a1',
    });
  });

  it('AC1 refuses another school, an unknown cohort and a foreign section', async () => {
    const h = harness();
    await expect(
      h.service.draft(actor('a1'), { ...draft, organizationId: 'o2' }),
    ).rejects.toMatchObject({ status: 403 });
    h.prisma.academic_cohort_versions.findFirst.mockResolvedValueOnce(null);
    await expect(h.service.draft(actor('a1'), draft)).rejects.toMatchObject({
      status: 404,
    });
    h.links.create.mockRejectedValueOnce(targetError);
    await expect(h.service.draft(actor('a1'), draft)).rejects.toMatchObject({
      response: { code: 'ENROLMENT_SECTION_LINK_TARGET_INVALID' },
    });
    h.links.create.mockRejectedValueOnce(new Error('other'));
    await expect(h.service.draft(actor('a1'), draft)).rejects.toThrow('other');
  });

  it('AC1 publication needs a named second person and a draft', async () => {
    await expect(
      new RefusingSectionLinkApprovers().isNamedApprover(),
    ).resolves.toBe(false);
    await expect(
      harness(false).service.publish(actor('a2'), publish),
    ).rejects.toMatchObject({ status: 403 });
    const h = harness();
    h.links.findFirst.mockResolvedValueOnce(null);
    await expect(h.service.publish(actor('a2'), publish)).rejects.toMatchObject(
      {
        status: 404,
      },
    );
    const link = {
      id: 'link-1',
      cohort_version_id: 'c1',
      drafted_by: 'a1',
      version_no: 2,
    };
    h.links.findFirst.mockResolvedValueOnce(link);
    await expect(h.service.publish(actor('a1'), publish)).rejects.toMatchObject(
      {
        response: { code: 'ENROLMENT_SECTION_LINK_SECOND_PERSON_REQUIRED' },
      },
    );
    h.links.findFirst.mockResolvedValueOnce(link).mockResolvedValueOnce(null);
    await expect(h.service.publish(actor('a2'), publish)).rejects.toMatchObject(
      {
        response: { code: 'ENROLMENT_SECTION_LINK_NOT_DRAFT' },
      },
    );
    expect(h.links.update).not.toHaveBeenCalled();
  });

  it('AC1 a nomination withdrawn before the writing transaction publishes nothing', async () => {
    const h = harness();
    // Named when first asked; withdrawn by the time the lock is held.
    h.approvers.isNamedApprover
      .mockResolvedValueOnce(true)
      .mockResolvedValueOnce(false);
    h.links.findFirst.mockResolvedValue({
      id: 'link-1',
      cohort_version_id: 'c1',
      drafted_by: 'a1',
    });
    await expect(h.service.publish(actor('a2'), publish)).rejects.toMatchObject(
      {
        response: { code: 'ENROLMENT_SECTION_LINK_APPROVER_NOT_NAMED' },
      },
    );
    // The second ask is made on the writing transaction.
    expect(h.approvers.isNamedApprover).toHaveBeenLastCalledWith(
      'o1',
      'cohort_section_link',
      'a2',
      h.prisma,
    );
    expect(h.links.update).not.toHaveBeenCalled();
    expect(h.links.updateMany).not.toHaveBeenCalled();
  });

  it('AC1 publishing supersedes the previous link and maps a moved section', async () => {
    const h = harness();
    const link = {
      id: 'link-1',
      cohort_version_id: 'c1',
      drafted_by: 'a1',
      version_no: 2,
    };
    h.links.findFirst.mockResolvedValue(link);
    await expect(
      h.service.publish(actor('a2'), publish),
    ).resolves.toMatchObject({ status: 'published', published_by: 'a2' });
    expect(h.links.updateMany).toHaveBeenCalledWith({
      where: {
        tenant_id: 't1',
        organization_id: 'o1',
        cohort_version_id: 'c1',
        status: 'published',
      },
      data: { status: 'superseded' },
    });
    h.links.update.mockRejectedValueOnce(targetError);
    await expect(h.service.publish(actor('a2'), publish)).rejects.toMatchObject(
      {
        response: { code: 'ENROLMENT_SECTION_LINK_TARGET_INVALID' },
      },
    );
  });
});
