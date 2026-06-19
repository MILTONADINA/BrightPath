import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

// Single-active-timetable state transition extracted from TimetableService for
// Q-10. R17-04-sib: exactly one timetables row per tenant may carry
// is_active=true, and findActive()/timetable-stats read it via
// findFirst({ tenant_id, is_active: true }) with NO orderBy, so a 0-active or
// 2-active state yields an empty or nondeterministic active-timetable read. The
// deactivate-all + activate-one transition is therefore atomic in one
// $transaction (mirrors academic-years.update / billing setDefault): if the
// activate throws after the deactivate commits, neither write persists, so the
// tenant is never left with zero active timetables. The caller must enforce
// tenant ownership of `id` (TimetableService.setActive runs findById first);
// the activate-one updateMany is itself re-scoped by tenant_id here.
@Injectable()
export class TimetableActivationService {
  constructor(private readonly prisma: PrismaService) {}

  setActive(id: string, tenantId: string) {
    return this.prisma.$transaction(async (tx) => {
      await tx.timetables.updateMany({
        where: { tenant_id: tenantId, is_active: true },
        data: { is_active: false },
      });
      return tx.timetables.update({
        where: { id },
        data: { is_active: true, updated_at: new Date() },
      });
    });
  }
}
