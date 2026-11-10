import { ForbiddenException } from '@nestjs/common';
import { RecognitionDefinitionsController } from './recognition-definitions.controller';
import { RecognitionDefinitionsService } from './recognition-definitions.service';
import type { RecognitionDefinitionStore } from './recognition-definitions.service';

/**
 * FR-011 (feature 63): POST /recognition/definitions writes only to the caller's
 * single school leaf. Tenant and school come from the role rows, so a caller
 * with several schools or tenant-wide authority is refused before any write.
 */
describe('FR-011 recognition definition endpoint', () => {
  const body = {
    code: 'reading-champion',
    criteria: { minimumBooks: 5 },
    criteriaKind: 'milestone',
    audience: 'learner_and_authorised_staff',
    altText: 'Gold badge with an open book',
    correctionRule: 'corrections append a new version',
    consentRef: 'consent-2026-term1',
    effectiveFrom: new Date('2026-11-01T00:00:00Z'),
  };

  function build(
    authorizedRoleRows: { role: string; organization_id?: string | null }[],
  ) {
    const insertDefinition = jest.fn().mockResolvedValue(undefined);
    const store: RecognitionDefinitionStore = {
      insertDefinition,
      findDefinition: jest.fn().mockResolvedValue(null),
      approveDefinition: jest.fn().mockResolvedValue(false),
    };
    const controller = new RecognitionDefinitionsController(
      new RecognitionDefinitionsService(store),
    );
    const req = {
      user: { sub: 'creator-1', tenant_id: 'tenant-1' },
      authorizedRoleRows,
    } as never;
    return { controller, insertDefinition, req };
  }

  it('FR-011 creates an unapproved definition scoped to the single caller school', async () => {
    const { controller, insertDefinition, req } = build([
      { role: 'admin', organization_id: 'school-a' },
    ]);
    const out = await controller.createDefinition(body as never, req);
    expect(out).toEqual({
      definitionId: expect.any(String),
      versionNo: 1,
    });
    expect(insertDefinition).toHaveBeenCalledWith(
      { tenantId: 'tenant-1', organizationId: 'school-a' },
      out.definitionId,
      expect.objectContaining({
        createdBy: 'creator-1',
        approvedBy: null,
        approvedAt: null,
        effectiveTo: null,
      }),
    );
  });

  it('FR-011 refuses a caller holding several schools and never writes', async () => {
    const { controller, insertDefinition, req } = build([
      { role: 'admin', organization_id: 'school-a' },
      { role: 'admin', organization_id: 'school-b' },
    ]);
    await expect(
      controller.createDefinition(body as never, req),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(insertDefinition).not.toHaveBeenCalled();
  });

  it('FR-011 refuses tenant-wide authority with no single school leaf and never writes', async () => {
    const { controller, insertDefinition, req } = build([
      { role: 'admin', organization_id: null },
    ]);
    await expect(
      controller.createDefinition(body as never, req),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(insertDefinition).not.toHaveBeenCalled();
  });
});
