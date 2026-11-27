import {
  assessmentSubmissionMismatch,
  recordPlacementAssessment,
} from './tvet-placement-assessment.helper';

jest.mock('./tvet-placement-assessment-schema.helper', () => ({
  requireAssessmentSchema: jest.fn().mockResolvedValue({
    id: 'sch-1',
    schema_version: 3,
    components: [
      {
        component_key: 'site',
        required_roles: ['supervisor'],
        scale_kind: 'categorical',
        scale_values: ['yes', 'no'],
      },
    ],
  }),
}));
jest.mock('./tvet-placement-capability.guard', () => ({
  assertPlacementCapability: jest.fn().mockResolvedValue(undefined),
}));
jest.mock('./tvet-placement-conflict.helper', () => ({
  assertAssessorIndependent: jest.fn().mockResolvedValue(undefined),
}));

describe('assessmentSubmissionMismatch', () => {
  it('names missing, unknown and duplicate components', () => {
    const components = [
      {
        component_key: 'site',
        required_roles: ['supervisor'],
        scale_kind: 'categorical',
        scale_values: ['yes'],
      },
      {
        component_key: 'hours',
        required_roles: ['learner'],
        scale_kind: 'categorical',
        scale_values: ['yes'],
      },
    ] as never;
    expect(
      assessmentSubmissionMismatch(components, 'supervisor', [
        { component_key: 'other', outcome: 'yes' },
        { component_key: 'other', outcome: 'yes' },
      ] as never),
    ).toMatchObject({
      missing_components: ['site'],
      unknown_components: ['other', 'other'],
      duplicate_components: ['other'],
    });
    expect(
      assessmentSubmissionMismatch(components, 'learner', [
        { component_key: 'hours', outcome: 'yes' },
      ] as never),
    ).toBeNull();
  });
});

describe('recordPlacementAssessment commit race', () => {
  const input = {
    role: 'supervisor',
    schema_version: 3,
    intent_id: 'idem-test-1',
    outcomes: [{ component_key: 'site', outcome: 'yes' }],
  };
  const committedRow = {
    component_key: 'site',
    outcome: 'yes',
    role: 'supervisor',
    assessor_id: 'assessor-1',
    schema_version: 3,
  };
  const mk = () => {
    const components = { findMany: jest.fn(), createManyAndReturn: jest.fn() };
    const prisma = {
      industry_attachments: {
        findFirst: jest.fn().mockResolvedValue({
          status: 'ongoing',
          student_id: 'stu-1',
          students: { organization_id: 'org-1' },
          student_program_enrollments: { program_id: 'prog-1' },
        }),
      },
      placement_assessment_components: components,
      $transaction: jest.fn(),
    };
    return {
      prisma,
      components,
      audit: { logAwait: jest.fn().mockResolvedValue(undefined) },
    };
  };
  const run = (m: ReturnType<typeof mk>) =>
    recordPlacementAssessment(
      m.prisma as never,
      m.audit as never,
      {} as never,
      {
        placementId: 'pl-1',
        tenantId: 'tenant-1',
        assessorId: 'assessor-1',
        input,
      } as never,
    );

  it('returns the committed rows when a concurrent identical retry won the race', async () => {
    const m = mk();
    m.components.findMany
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([committedRow]);
    m.prisma.$transaction.mockRejectedValue(new Error('unique'));
    await expect(run(m)).resolves.toEqual({
      schema_version: 3,
      outcomes: [committedRow],
    });
  });

  it('rethrows when the committed rows belong to a different submission', async () => {
    const m = mk();
    const boom = new Error('unique');
    m.components.findMany
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([{ ...committedRow, outcome: 'no' }]);
    m.prisma.$transaction.mockRejectedValue(boom);
    await expect(run(m)).rejects.toBe(boom);
  });

  it('rethrows when nothing was committed', async () => {
    const m = mk();
    const boom = new Error('db down');
    m.components.findMany.mockResolvedValue([]);
    m.prisma.$transaction.mockRejectedValue(boom);
    await expect(run(m)).rejects.toBe(boom);
  });

  it('creates the rows and audits them inside the transaction', async () => {
    const m = mk();
    m.components.findMany.mockResolvedValue([]);
    m.components.createManyAndReturn.mockResolvedValue([committedRow]);
    m.prisma.$transaction.mockImplementation(
      async (fn: (tx: unknown) => unknown) =>
        fn({ placement_assessment_components: m.components }),
    );
    await expect(run(m)).resolves.toEqual({
      schema_version: 3,
      outcomes: [committedRow],
    });
    expect(
      m.components.createManyAndReturn.mock.calls[0][0].data[0],
    ).toMatchObject({
      schema_id: 'sch-1',
      component_key: 'site',
      role: 'supervisor',
      assessor_id: 'assessor-1',
      organization_id: 'org-1',
    });
    expect(m.audit.logAwait).toHaveBeenCalledWith(
      expect.objectContaining({
        resourceId: 'pl-1',
        changes: expect.objectContaining({ components: ['site'] }),
      }),
      expect.objectContaining({ tx: expect.anything() }),
    );
  });
});
