import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import type { GradeReadCaller } from './grades-read-authorization.helper';
import { transcriptRequestSchoolWhere } from './transcript-request-scope.helper';
import {
  digestOf,
  verifyEd25519Signature,
} from './transcript-signature.helper';
import { deriveKeyState } from './transcript-issuer-key-state.helper';
import { loadKeyEvents } from './transcript-issuer-key-store.helper';

/**
 * FR-015 (BP-BLUEPRINT-0586-001): the official issuance record. It reports the
 * issuer, issuance time, exact-bytes digest, algorithm, key version and supersession
 * stored with the issued row, and re-verifies both on read: the digest is recomputed
 * from the stored bytes and the signature is checked against the issuer key version
 * the row names. A digest mismatch is a conflict, never a verified record. The
 * record is school-scoped (ADR-006): a sibling school's issuance is the same 404 as a
 * missing one.
 *
 * US-90.10: the key state of the version that signed (superseded after a rotation, revoked
 * after a revocation) and the corrected issuance that supersedes this one are reported
 * with the record. The issuance row is never modified; the forward pointer is read from
 * the successor row, which names this one in `supersedes`. A rotated key therefore keeps
 * verifying the old bytes, and a revoked one is reported, never hidden.
 */
@Injectable()
export class TranscriptIssuanceRecordService {
  constructor(private readonly prisma: PrismaService) {}

  async record(tenantId: string, caller: GradeReadCaller, issuanceId: string) {
    const row = await this.prisma.transcript_issuances.findFirst({
      where: { id: issuanceId, tenant_id: tenantId },
    });
    if (!row) throw new NotFoundException('Transcript issuance not found');
    const request = await this.prisma.transcript_requests.findFirst({
      where: {
        id: row.request_id,
        ...(await transcriptRequestSchoolWhere(
          this.prisma,
          tenantId,
          caller.userId,
        )),
      },
      select: { id: true },
    });
    if (!request) throw new NotFoundException('Transcript issuance not found');

    const bytes = Buffer.from(row.artifact_bytes);
    if (digestOf(bytes) !== row.artifact_digest) {
      throw new ConflictException({
        code: 'TRANSCRIPT.ISSUANCE.DIGEST_MISMATCH',
        message:
          'The stored bytes do not match the recorded digest; the record is not verified',
      });
    }
    const key = await this.prisma.transcript_issuer_keys.findFirst({
      where: {
        tenant_id: tenantId,
        issuer_id: row.issuer_id,
        key_version: row.key_version,
      },
      select: { public_key_pem: true },
    });
    const signatureValid =
      key !== null &&
      verifyEd25519Signature(
        bytes,
        Buffer.from(row.signature, 'base64'),
        key.public_key_pem,
      );

    const events = await loadKeyEvents(this.prisma, tenantId, row.issuer_id);
    const successor = await this.prisma.transcript_issuances.findFirst({
      where: {
        tenant_id: tenantId,
        request_id: row.request_id,
        supersedes: row.id,
      },
      select: { id: true },
    });

    return {
      id: row.id,
      request_id: row.request_id,
      issuance_no: row.issuance_no,
      issuer_id: row.issuer_id,
      schema_version: row.schema_version,
      issued_at: row.issued_at,
      artifact_digest: row.artifact_digest,
      supersedes: row.supersedes,
      superseded_by: successor?.id ?? null,
      verification: {
        algorithm: row.algorithm,
        key_version: row.key_version,
        key_found: key !== null,
        key_state: key ? deriveKeyState(events, row.key_version) : null,
        digest_matches: true,
        signature_valid: signatureValid,
      },
    };
  }
}
