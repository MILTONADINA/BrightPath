import { BadRequestException, NotFoundException } from '@nestjs/common';
import { InstitutionRulesCertificationService } from './institution-rules-certification.service';

const ctx = {
  tenantId: 'tenant-test-1',
  userId: 'user-test-1',
  organizationId: 'org-test-1',
};
const PROGRAMME = 'prog-1';

const version = (n: number) => ({
  id: `cert-${n}`,
  tenant_id: ctx.tenantId,
  organization_id: ctx.organizationId,
  programme_id: PROGRAMME,
  version_no: n,
  supersedes_id: null,
  regulator_authority_version_id: 'reg-1',
  accreditor_vocabulary_version_id: 'voc-1',
  composition_rule: { theory: 40, practical: 60 },
  source_document_ref: 'doc-1',
  intent_id: `idem-test-${n}`,
  created_by: ctx.userId,
  created_at: new Date('2026-11-01T00:00:00.000Z'),
});

function build(rows: unknown[], programme: unknown = { id: PROGRAMME }) {
  const prisma = {
    programs: { findFirst: jest.fn().mockResolvedValue(programme) },
    certification_rule_versions: {
      findMany: jest.fn().mockResolvedValue(rows),
    },
  };
  return {
    prisma,
    service: new InstitutionRulesCertificationService(prisma as never),
  };
}

describe('InstitutionRulesCertificationService.listForProgramme', () => {
  it('answers not found for a programme outside the leaf school and reads no versions', async () => {
    const h = build([], null);
    await expect(
      h.service.listForProgramme(ctx, PROGRAMME, {}),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(h.prisma.programs.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          id: PROGRAMME,
          tenant_id: ctx.tenantId,
          organization_id: ctx.organizationId,
        },
      }),
    );
    expect(
      h.prisma.certification_rule_versions.findMany,
    ).not.toHaveBeenCalled();
  });

  it('returns the newest page with a version cursor when more rows exist', async () => {
    const h = build([version(3), version(2), version(1)]);
    const page = await h.service.listForProgramme(ctx, PROGRAMME, { limit: 2 });
    expect(page.items.map((i) => i.version_no)).toEqual([3, 2]);
    expect(page.next_cursor).toBe('2');
    expect(page.items[0]).toMatchObject({
      programme_id: PROGRAMME,
      regulator_authority_version_id: 'reg-1',
    });
    const args = h.prisma.certification_rule_versions.findMany.mock.calls[0][0];
    expect(args.take).toBe(3);
    expect(args.orderBy).toEqual({ version_no: 'desc' });
    expect(args.where).toEqual({
      tenant_id: ctx.tenantId,
      organization_id: ctx.organizationId,
      programme_id: PROGRAMME,
    });
  });

  it('applies the before-version cursor and ends with no next cursor on the last page', async () => {
    const h = build([version(1)]);
    const page = await h.service.listForProgramme(ctx, PROGRAMME, {
      cursor: '2',
    });
    expect(page).toMatchObject({ next_cursor: null });
    expect(page.items).toHaveLength(1);
    const args = h.prisma.certification_rule_versions.findMany.mock.calls[0][0];
    expect(args.where.version_no).toEqual({ lt: 2 });
    expect(args.take).toBe(26);
  });

  it('refuses a cursor that is not a positive version number before reading', async () => {
    const h = build([]);
    await expect(
      h.service.listForProgramme(ctx, PROGRAMME, { cursor: 'abc' }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(
      h.prisma.certification_rule_versions.findMany,
    ).not.toHaveBeenCalled();
  });
});
