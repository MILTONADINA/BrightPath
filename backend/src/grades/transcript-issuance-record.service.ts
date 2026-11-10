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

/**
 * FR-015 (BP-BLUEPRINT-0586-001): the official issuance record. It reports the
 * issuer, issuance time, exact-bytes digest, algorithm, key version and supersession
 * stored with the issued row, and re-verifies both on read: the digest is recomputed
 * from the stored bytes and the signature is checked against the issuer key version
 * the row names. A digest mismatch is a conflict, never a verified record. The
 * record is school-scoped (ADR-006): a sibling school's issuance is the same 404 as a
 * missing one.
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

    return {
      id: row.id,
      request_id: row.request_id,
      issuance_no: row.issuance_no,
      issuer_id: row.issuer_id,
      schema_version: row.schema_version,
      issued_at: row.issued_at,
      artifact_digest: row.artifact_digest,
      supersedes: row.supersedes,
      verification: {
        algorithm: row.algorithm,
        key_version: row.key_version,
        key_found: key !== null,
        digest_matches: true,
        signature_valid: signatureValid,
      },
    };
  }
}
