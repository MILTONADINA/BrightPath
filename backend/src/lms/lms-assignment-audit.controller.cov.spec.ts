import { LmsAssignmentAuditController } from './lms-assignment-audit.controller';

describe('LmsAssignmentAuditController', () => {
  const auditService = {
    versions: jest.fn().mockResolvedValue({ items: [] }),
    lateness: jest.fn().mockResolvedValue({ items: [] }),
  };
  const consequenceService = {
    decide: jest.fn().mockResolvedValue({ id: 'c1' }),
  };
  const controller = new LmsAssignmentAuditController(
    auditService as never,
    consequenceService as never,
  );
  const req = {
    user: { sub: 'u1' },
    authorizedRoleRows: [{ role: 'teacher' }],
    headers: { 'idempotency-key': 'idem-test-1' },
  };

  it('reads attempt versions and lateness for the caller school rows', async () => {
    const query = { limit: 10 } as never;
    await expect(
      controller.versions('a1', 'att-1', query, req as never),
    ).resolves.toEqual({ items: [] });
    expect(auditService.versions).toHaveBeenCalledWith(
      'u1',
      'a1',
      'att-1',
      query,
      req.authorizedRoleRows,
    );
    await expect(
      controller.lateness('a1', query, { user: { sub: 'u1' } } as never),
    ).resolves.toEqual({ items: [] });
    expect(auditService.lateness).toHaveBeenCalledWith('u1', 'a1', query, []);
  });

  it('requires an idempotency key before recording a consequence', async () => {
    const dto = { decision: 'accept' } as never;
    await expect(
      controller.decide('a1', 'f1', dto, req as never),
    ).resolves.toEqual({ id: 'c1' });
    expect(consequenceService.decide).toHaveBeenCalledWith(
      'u1',
      'a1',
      'f1',
      dto,
      req.authorizedRoleRows,
    );
    expect(() =>
      controller.decide('a1', 'f1', dto, {
        user: { sub: 'u1' },
        headers: {},
      } as never),
    ).toThrow();
  });
});
