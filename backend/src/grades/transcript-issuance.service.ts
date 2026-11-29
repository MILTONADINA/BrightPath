import {
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  UnprocessableEntityException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import type { GradeReadCaller } from './grades-read-authorization.helper';
import { IssueTranscriptDto } from './dto/transcript-issuance.dto';
import { TranscriptDocumentService } from './transcript-document.service';
import { TranscriptIssuerKeyService } from './transcript-issuer-key.service';
import {
  advanceTrail,
  buildIssuanceArtifact,
  startTrail,
} from './transcript-issuance-state.helper';
import {
  assertSameIssuance,
  issuanceView,
  persistIssuance,
} from './transcript-issuance-write.helper';
import { findIssuableRequest } from './transcript-issuance-scope.helper';
import {
  TRANSCRIPT_SIGNER,
  type TranscriptSigner,
} from './transcript-signer.adapter';
import { verifyEd25519Signature } from './transcript-signature.helper';
import {
  requiredTranscriptTtlMs,
  TRANSCRIPT_RETENTION_ENV,
} from './transcript-ttl-config.helper';
import { assertTranscriptActivationEvidenced } from './transcript-activation-gate.helper';

const REFUSED_REQUEST_STATUSES = ['rejected', 'cancelled'];

/**
 * FR-018 (BP-BLUEPRINT-0588-001): official issuance. Every step is checked before the row
 * exists: request scope, issuer separate from preparer, an active issuer key, a frozen GPA
 * source, an approved schema (through the minimization path), a signature by the active
 * key that verifies over the exact bytes. A failure at any step writes nothing. A reissue
 * supersedes the prior issuance. FR-026: issuance first consults the activation gate.
 */
@Injectable()
export class TranscriptIssuanceService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly keys: TranscriptIssuerKeyService,
    private readonly documents: TranscriptDocumentService,
    @Inject(TRANSCRIPT_SIGNER) private readonly signer: TranscriptSigner,
  ) {}

  async issue(
    tenantId: string,
    caller: GradeReadCaller,
    requestId: string,
    dto: IssueTranscriptDto,
  ) {
    const replay = await this.prisma.transcript_issuances.findFirst({
      where: { tenant_id: tenantId, intent_id: dto.intent_id },
    });
    if (replay) {
      // API_DESIGN_SPEC:38: the key is bound to actor/scope. The replay passes the
      // first write's school scope (same 404 as an absent request) and answers
      // only the actor who issued it; anyone else gets the reused-intent 409.
      await findIssuableRequest(
        this.prisma,
        tenantId,
        caller.userId,
        requestId,
      );
      return issuanceView(
        assertSameIssuance(replay, requestId, dto.issuer_id, caller.userId),
      );
    }
    const request = await findIssuableRequest(
      this.prisma,
      tenantId,
      caller.userId,
      requestId,
    );
    // Authorize before the activation gate too: an out-of-school caller must
    // get the same 404 for an unknown intent even while activation is blocked.
    // FR-026 / US-90.14: refused (409, nothing written) until every evidence case passed.
    await assertTranscriptActivationEvidenced();
    // FR-018: the retention window is institution configuration with no default.
    const retentionTtlMs = requiredTranscriptTtlMs(TRANSCRIPT_RETENTION_ENV);
    if (REFUSED_REQUEST_STATUSES.includes(request.status ?? '')) {
      throw new ConflictException({
        code: 'TRANSCRIPT.REQUEST.NOT_ISSUABLE',
        message: 'This transcript request is no longer open for issuance',
      });
    }
    if (request.requested_by === caller.userId) {
      throw new ForbiddenException({
        code: 'TRANSCRIPT.ISSUER.SAME_AS_PREPARER',
        message: 'The issuer cannot be the user who prepared the request',
      });
    }

    let trail = startTrail(new Date());
    const key = await this.keys.activeSigningKey(tenantId, dto.issuer_id);
    const projection = await this.prisma.gpa_projections.findFirst({
      where: { tenant_id: tenantId, student_id: request.student_id },
      orderBy: { version_no: 'desc' },
    });
    if (!projection) {
      throw new UnprocessableEntityException({
        code: 'TRANSCRIPT.SOURCE.NOT_FROZEN',
        message: 'No GPA projection exists to freeze the source from',
      });
    }
    trail = advanceTrail(trail, 'source_frozen', new Date());

    const minimized = await this.documents.issueMinimizedDocument(
      tenantId,
      caller,
      {
        student_id: request.student_id,
        issuer_id: dto.issuer_id,
        requested_fields: dto.requested_fields,
      },
    );
    const issuedAt = new Date();
    trail = advanceTrail(trail, 'generating', issuedAt);
    const artifact = buildIssuanceArtifact({
      issuerId: dto.issuer_id,
      schemaVersion: minimized.schema_version,
      document: minimized.document,
      sourceProjectionId: projection.id,
      sourceContentAddress: projection.content_address,
      issuedAt,
    });
    const signature = await this.signer.sign(key.custody_ref, artifact.bytes);
    trail = advanceTrail(trail, 'verified', new Date());
    if (
      !verifyEd25519Signature(artifact.bytes, signature, key.public_key_pem)
    ) {
      throw new ConflictException({
        code: 'TRANSCRIPT.SIGNATURE.INVALID',
        message:
          'The issuer signature does not verify against the active key; issuance is stopped',
      });
    }
    trail = advanceTrail(trail, 'issued', new Date());

    const write = {
      tenantId,
      retentionTtlMs,
      userId: caller.userId,
      requestId,
      intentId: dto.intent_id,
      issuerId: dto.issuer_id,
      schemaVersion: minimized.schema_version,
      sourceProjectionId: projection.id,
      sourceContentAddress: projection.content_address,
      artifactBytes: artifact.bytes,
      artifactDigest: artifact.digest,
      keyVersion: key.key_version,
      signature: signature.toString('base64'),
      trail,
      issuedAt,
    };
    try {
      return issuanceView(
        await persistIssuance(this.prisma, this.audit, write),
      );
    } catch (error) {
      // US-90.14: a concurrent issuance that won the issuance number leaves one complete
      // artifact; this one is the same intent replayed or an explicit conflict.
      if (!isUniqueViolation(error)) throw error;
      const raced = await this.prisma.transcript_issuances.findFirst({
        where: { tenant_id: tenantId, intent_id: dto.intent_id },
      });
      if (raced) {
        return issuanceView(
          assertSameIssuance(raced, requestId, dto.issuer_id, caller.userId),
        );
      }
      throw new ConflictException({
        code: 'TRANSCRIPT.ISSUANCE.CONCURRENT',
        message:
          'A concurrent issuance won this request; read the current issuance and retry',
      });
    }
  }
}

function isUniqueViolation(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === 'P2002'
  );
}
