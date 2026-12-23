import { Prisma, type PrismaClient } from '@prisma/client';
import { auditTertiary } from '../attendance/tertiary-attendance-decisions.helper';
import type { QrChallenge } from './tertiary-attendance-qr.helper';
import type {
  TertiaryAttendanceScope,
  TertiaryAttendanceStore,
} from './tertiary-attendance-store.port';
import type { TertiaryAttendanceEvidenceStore } from './tertiary-attendance-evidence-flow.helper';
import { scopeWhere } from './tertiary-attendance-prisma-batches.helper';
import {
  conflict,
  json,
  notFound,
  same,
} from './tertiary-attendance-prisma-values.helper';

function challenge(row: {
  id: string;
  tenant_id: string;
  organization_id: string;
  session_id: string;
  offering_id: string;
  issuer_id: string;
  expires_at: Date;
  challenge_data: Prisma.JsonValue;
}): QrChallenge {
  const data = row.challenge_data;
  if (
    !data ||
    typeof data !== 'object' ||
    Array.isArray(data) ||
    typeof data.issuerAuthorised !== 'boolean'
  )
    conflict();
  return {
    challengeId: row.id,
    tenantId: row.tenant_id,
    schoolId: row.organization_id,
    sessionId: row.session_id,
    offeringId: row.offering_id,
    issuerId: row.issuer_id,
    expiresAtIso: row.expires_at.toISOString(),
    issuerAuthorised: data.issuerAuthorised,
  };
}

/** Internal evidence persistence; no capture method is admitted or decision written. */
export class PrismaTertiaryAttendanceEvidence
  implements
    Pick<
      TertiaryAttendanceStore,
      'qrChallenge' | 'issueQrChallenge' | 'nfcReader'
    >,
    Pick<TertiaryAttendanceEvidenceStore, 'nfcCard'>
{
  constructor(private readonly db: PrismaClient) {}

  async qrChallenge(scope: TertiaryAttendanceScope, challengeId: string) {
    const row = await this.db.attendance_qr_challenges.findFirst({
      where: { ...scopeWhere(scope), id: challengeId },
    });
    return row ? challenge(row) : null;
  }

  async issueQrChallenge(
    scope: TertiaryAttendanceScope,
    sessionId: string,
    next: QrChallenge,
  ) {
    if (
      next.tenantId !== scope.tenantId ||
      next.schoolId !== scope.organizationId ||
      next.sessionId !== sessionId ||
      !next.issuerAuthorised ||
      !Number.isFinite(Date.parse(next.expiresAtIso))
    )
      conflict();
    return this.db.$transaction(
      async (tx) => {
        await tx.$executeRaw(Prisma.sql`SET LOCAL TIME ZONE 'UTC'`);
        const sessions = await tx.$queryRaw<
          { offering_id: string }[]
        >(Prisma.sql`
        SELECT offering_id FROM public.course_sessions WHERE tenant_id=${scope.tenantId}::uuid
        AND organization_id=${scope.organizationId}::uuid AND id=${sessionId}::uuid FOR UPDATE`);
        if (sessions.length !== 1) notFound();
        if (sessions[0].offering_id !== next.offeringId) conflict();
        const existing = await tx.attendance_qr_challenges.findFirst({
          where: { ...scopeWhere(scope), id: next.challengeId },
        });
        if (existing) {
          const stored = challenge(existing);
          // The service recomputes expiry from Date.now() on a lost-response retry.
          // Intent-derived identity replays the original expiry; it never extends it.
          if (!same(stored, { ...next, expiresAtIso: stored.expiresAtIso }))
            conflict();
          return stored;
        }
        const row = await tx.attendance_qr_challenges.create({
          data: {
            ...scopeWhere(scope),
            id: next.challengeId,
            session_id: sessionId,
            offering_id: next.offeringId,
            issuer_id: next.issuerId,
            expires_at: new Date(next.expiresAtIso),
            challenge_data: json(next),
          },
        });
        await auditTertiary(
          tx,
          { ...scope, userId: next.issuerId },
          'tertiary_attendance.qr.issued',
          'attendance_qr_challenges',
          row.id,
          { challenge_id: row.id, session_id: sessionId },
        );
        return challenge(row);
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted },
    );
  }

  async nfcReader(scope: TertiaryAttendanceScope, readerId: string) {
    const row = await this.db.attendance_nfc_readers.findFirst({
      where: { ...scopeWhere(scope), id: readerId },
    });
    return row
      ? {
          readerId: row.id,
          tenantId: row.tenant_id,
          schoolId: row.organization_id,
          registered: row.registered,
          attested: row.attested,
          revoked: row.revoked,
          lastSequence: row.last_sequence,
        }
      : null;
  }

  async nfcCard(scope: TertiaryAttendanceScope, cardId: string) {
    const row = await this.db.attendance_nfc_cards.findFirst({
      where: { ...scopeWhere(scope), id: cardId },
    });
    return row
      ? {
          cardUid: row.card_uid,
          principalId: row.principal_id,
          revoked: row.revoked,
          shared: row.shared,
        }
      : null;
  }
}
