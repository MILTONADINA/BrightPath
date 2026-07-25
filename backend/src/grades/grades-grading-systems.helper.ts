import { PrismaService } from '../prisma/prisma.service';
import { SetupGradingSystemsDto } from './dto/setup-grading-systems.dto';

/**
 * Apply the tenant's grading-system configuration.
 *
 * Must NOT delete-and-recreate: the tenant's letter-grade boundaries live in
 * `grading_systems.grade_ranges` (written by `saveScaleSettings` on the
 * `(tenant_id, 'letter')` row), and a wholesale replace would drop that JSON —
 * silently reverting every future `calculateLetterGrade` to the hardcoded
 * A>=90 ladder. So: upsert each submitted system on the
 * `(tenant_id, system_type)` unique key touching only the activation flags, and
 * DEACTIVATE (never delete) the systems absent from the payload.
 *
 * Extracted from GradesGradingService to stay within the 200-line service cap.
 */
export async function applyGradingSystems(
  prisma: PrismaService,
  dto: SetupGradingSystemsDto,
  tenantId: string,
) {
  const systems = dto.grading_systems ?? [];
  const submittedTypes = [...new Set(systems.map((s) => s.system_type))];
  return prisma.$transaction(async (tx) => {
    const now = new Date();
    for (const [index, system] of systems.entries()) {
      const isActive = system.is_active ?? true;
      const isDefault = system.is_default ?? index === 0;
      await tx.grading_systems.upsert({
        where: {
          tenant_id_system_type: {
            tenant_id: tenantId,
            system_type: system.system_type,
          },
        },
        // grade_ranges deliberately untouched — preserving the configured scale.
        update: { is_active: isActive, is_default: isDefault, updated_at: now },
        create: {
          tenant_id: tenantId,
          system_type: system.system_type,
          is_active: isActive,
          is_default: isDefault,
        },
      });
    }
    // Omitted systems are retired, not removed, so their ranges survive a
    // later re-enable.
    await tx.grading_systems.updateMany({
      where: { tenant_id: tenantId, system_type: { notIn: submittedTypes } },
      data: { is_active: false, is_default: false, updated_at: now },
    });
    return { success: true };
  });
}
