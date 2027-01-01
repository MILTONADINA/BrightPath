import { LocalePolicySubjectController } from './locale-policy-subject.controller';

const req = { user: { sub: 'actor-test-1', tenant_id: 'tenant-test-1' } };
const school = { organization_id: 'org-test-1' };
const dto = { intent_id: 'idem-test-1' };

describe('LocalePolicySubjectController methods', () => {
  const subjects = {
    create: jest.fn().mockResolvedValue({ id: 's1' }),
    supersede: jest.fn().mockResolvedValue({ id: 's2' }),
    archive: jest.fn().mockResolvedValue({ id: 's3' }),
    list: jest.fn().mockResolvedValue({ items: [] }),
    get: jest.fn().mockResolvedValue({ id: 's1' }),
  };
  const controller = new LocalePolicySubjectController(
    subjects as never,
    {
      actor: (r: { user: { sub: string; tenant_id: string } }) => ({
        tenantId: r.user.tenant_id,
        actorId: r.user.sub,
      }),
    } as never,
  );

  it('forwards create, supersede and archive with the session actor', async () => {
    await expect(
      controller.create(req, dto as never, 'idem-test-1'),
    ).resolves.toEqual({ id: 's1' });
    expect(subjects.create).toHaveBeenCalledWith(
      expect.objectContaining({
        tenantId: 'tenant-test-1',
        actorId: 'actor-test-1',
      }),
      dto,
    );
    await controller.supersede(req, 's1', school as never, dto as never);
    expect(subjects.supersede).toHaveBeenCalledWith(
      expect.objectContaining({ tenantId: 'tenant-test-1' }),
      's1',
      'org-test-1',
      dto,
    );
    await controller.archive(
      req,
      's1',
      school as never,
      dto as never,
      undefined,
    );
    expect(subjects.archive).toHaveBeenCalledWith(
      expect.objectContaining({ actorId: 'actor-test-1' }),
      's1',
      'org-test-1',
      dto,
    );
  });

  it('lists with history and reads one version in the school', async () => {
    const query = {
      organization_id: 'org-test-1',
      limit: 10,
      after: 'cursor-1',
      include_history: true,
    };
    await expect(controller.list(req, query as never)).resolves.toEqual({
      items: [],
    });
    expect(subjects.list).toHaveBeenCalledWith(
      expect.objectContaining({ tenantId: 'tenant-test-1' }),
      'org-test-1',
      10,
      'cursor-1',
      true,
    );
    await expect(controller.get(req, 's1', school as never)).resolves.toEqual({
      id: 's1',
    });
    expect(subjects.get).toHaveBeenCalledWith(
      expect.objectContaining({ actorId: 'actor-test-1' }),
      's1',
      'org-test-1',
    );
  });
});
