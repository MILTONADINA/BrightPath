import { LocalePolicyLevelStructureController } from './locale-policy-level-structure.controller';

const req = { user: { sub: 'actor-test-1', tenant_id: 'tenant-test-1' } };
const school = { organization_id: 'org-test-1' };
const dto = { intent_id: 'idem-test-1' };

describe('LocalePolicyLevelStructureController methods', () => {
  const structures = {
    create: jest.fn().mockResolvedValue({ id: 'lv1' }),
    supersede: jest.fn().mockResolvedValue({ id: 'lv2' }),
    list: jest.fn().mockResolvedValue({ items: ['a'] }),
    get: jest.fn().mockResolvedValue({ id: 'lv1' }),
  };
  const controller = new LocalePolicyLevelStructureController(
    structures as never,
  );

  it('creates and supersedes under the session actor and school', async () => {
    await expect(controller.create(req, dto as never)).resolves.toEqual({
      id: 'lv1',
    });
    expect(structures.create).toHaveBeenCalledWith(
      expect.objectContaining({
        tenantId: 'tenant-test-1',
        actorId: 'actor-test-1',
      }),
      dto,
    );
    await controller.supersede(
      req,
      'lv1',
      school as never,
      dto as never,
      'idem-test-1',
    );
    expect(structures.supersede).toHaveBeenCalledWith(
      expect.objectContaining({ actorId: 'actor-test-1' }),
      'lv1',
      'org-test-1',
      dto,
    );
  });

  it('lists a keyset page and reads one structure', async () => {
    await expect(
      controller.list(req, {
        organization_id: 'org-test-1',
        limit: 5,
        after: 'c1',
      } as never),
    ).resolves.toEqual({ items: ['a'] });
    expect(structures.list).toHaveBeenCalledWith(
      expect.objectContaining({ tenantId: 'tenant-test-1' }),
      'org-test-1',
      5,
      'c1',
    );
    await expect(controller.get(req, 'lv1', school as never)).resolves.toEqual({
      id: 'lv1',
    });
    expect(structures.get).toHaveBeenCalledWith(
      expect.objectContaining({ tenantId: 'tenant-test-1' }),
      'lv1',
      'org-test-1',
    );
  });
});
