import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

// Single-active-timetable state transition extracted from TimetableService for
// Q-10. R17-04-sib: exactly one timetables row per tenant may carry
// is_active=true, and findActive()/timetable-stats read it via
// findFirst({ tenant_id, is_active: true }) with NO orderBy, so a 0-active or
// 2-active state yields an empty or nondeterministic active-timetable read.
// Finding[9]: a deactivate-all updateMany + activate-one update inside one
// $transaction at DEFAULT Read-Committed is NOT race-free — two concurrent
// activations of DIFFERENT rows never touch a common row, so both commit and
// BOTH end is_active=true (no partial unique index exists to serialize them).
// The transition is therefore a SINGLE atomic UPDATE: `is_active = (id =
// target)` over every tenant-scoped row sets exactly one active in one
// statement, so concurrent activations serialize on the same rows and last
// writer wins with a still-consistent single-active state. The caller enforces
// tenant ownership of `id` (TimetableService.setActive runs findById first);
// the UPDATE is itself re-scoped by tenant_id here.
@Injectable()
export class TimetableActivationService {
  constructor(private readonly prisma: PrismaService) {}

  async setActive(id: string, tenantId: string, organizationId: string) {
    await this.prisma.$executeRaw`
      UPDATE timetables
      SET is_active = (id = ${id}::uuid), updated_at = NOW()
      WHERE tenant_id = ${tenantId}::uuid
        AND organization_id = ${organizationId}::uuid`;
    // Return the activated row to preserve the prior update() return shape.
    // Ownership/existence is already proven by the caller's findById guard.
    return this.prisma.timetables.findFirstOrThrow({
      where: { id, tenant_id: tenantId, organization_id: organizationId },
    });
  }

  // Activation-aware PATCH writer (R-update-invariant). A generic update must
  // NOT write is_active=true directly: a bare update skips the deactivate-all
  // step and leaves the tenant with two active timetables, making the
  // findActive() findFirst({ is_active: true }, no orderBy) read nondeterministic
  // and silently corrupting every teacher/class schedule lookup. So we apply the
  // non-activation fields here and route a true activation through the atomic
  // setActive() transition. is_active=false stays a plain field write. The caller
  // (TimetableService.update) has already proven tenant ownership + FK scoping.
  async applyUpdate(
    id: string,
    tenantId: string,
    organizationId: string,
    data: Prisma.timetablesUncheckedUpdateInput,
  ) {
    const { is_active, ...rest } = data;
    // effective_from/to are @db.Date columns; the UpdateTimetableDto delivers
    // them as date-only strings ('2026-01-06') which Prisma's DateTime input
    // rejects with a PrismaClientValidationError (PATCH 400s while create works).
    // Coerce to Date, mirroring createTimetableForTenant. null/undefined pass
    // through untouched so clearing effective_to still works.
    if (typeof rest.effective_from === 'string') {
      rest.effective_from = new Date(rest.effective_from);
    }
    if (typeof rest.effective_to === 'string') {
      rest.effective_to = new Date(rest.effective_to);
    }
    const updated = await this.prisma.timetables.update({
      where: { id, tenant_id: tenantId, organization_id: organizationId },
      data: {
        ...rest,
        ...(is_active === false ? { is_active: false } : {}),
        updated_at: new Date(),
      },
    });
    return is_active === true
      ? this.setActive(id, tenantId, organizationId)
      : updated;
  }
}
