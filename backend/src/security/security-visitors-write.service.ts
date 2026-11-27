import { Injectable } from '@nestjs/common';
import { CheckInVisitorDto } from './dto/security-extras.dto';
import { legacyVisitorWriteRetired } from './security-visitor-logs.helper';

/**
 * SecurityVisitorsWriteService — the legacy `visitor_logs` writer, retired.
 *
 * Feature 33 FR-015 requires exit, expiry and correction to append auditable
 * history and never rewrite the original entry; the legacy table has no event
 * history, no leaf-school scope and its check-out rewrites the row. It therefore
 * refuses every write, deny-by-default, with
 * SECURITY.VISITOR.LEGACY_WRITE_RETIRED before touching any table. Nothing is
 * created: no visitor log, user, role, session, invitation or permission
 * (FR-014). `/security-ops/visitor-entries` is the only visitor writer.
 */
@Injectable()
export class SecurityVisitorsWriteService {
  /** Legacy check-in: refused; collects nothing (FR-013, FR-014). */
  checkIn(_callerId: string, _dto: CheckInVisitorDto): Promise<never> {
    return Promise.reject(legacyVisitorWriteRetired());
  }

  /** Legacy check-out: refused; never overwrites recorded history (FR-015). */
  checkOut(_callerId: string, _visitorLogId: string): Promise<never> {
    return Promise.reject(legacyVisitorWriteRetired());
  }
}
