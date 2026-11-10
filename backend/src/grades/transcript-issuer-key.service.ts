import { ConflictException, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import {
  RegisterIssuerKeyDto,
  RevokeIssuerKeyDto,
} from './dto/transcript-issuer-key.dto';
import {
  assertEd25519PublicKey,
  assertSameRegistration,
  deriveKeyState,
  type IssuerKeyState,
} from './transcript-issuer-key-state.helper';
import {
  appendSupersededEvent,
  assertSameRevocation,
  findKeyVersion,
  isUniqueViolation,
  loadKeyEvents,
} from './transcript-issuer-key-store.helper';

/**
 * FR-013 (BP-BLUEPRINT-0585-001): issuer key custody. Registering a version after an
 * active one is the rotation: the prior version gets an append-only `superseded` event in
 * the same transaction. Revoking a version is append-only. Only public key material and
 * an opaque custody reference are stored; the private key is never read here.
 */
@Injectable()
export class TranscriptIssuerKeyService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async register(tenantId: string, userId: string, dto: RegisterIssuerKeyDto) {
    const replay = await this.prisma.transcript_issuer_keys.findFirst({
      where: { tenant_id: tenantId, intent_id: dto.intent_id },
    });
    if (replay) return assertSameRegistration(replay, dto);
    assertEd25519PublicKey(dto.public_key_pem);
    try {
      return await this.prisma.$transaction(async (tx) => {
        const latest = await tx.transcript_issuer_keys.findFirst({
          where: { tenant_id: tenantId, issuer_id: dto.issuer_id },
          orderBy: { key_version: 'desc' },
          select: { key_version: true },
        });
        const keyVersion = (latest?.key_version ?? 0) + 1;
        const row = await tx.transcript_issuer_keys.create({
          data: {
            tenant_id: tenantId,
            issuer_id: dto.issuer_id,
            key_version: keyVersion,
            algorithm: 'ed25519',
            public_key_pem: dto.public_key_pem,
            custody_ref: dto.custody_ref,
            intent_id: dto.intent_id,
            registered_by: userId,
          },
        });
        if (latest) {
          await appendSupersededEvent(tx, tenantId, userId, {
            issuerId: dto.issuer_id,
            keyVersion: latest.key_version,
            supersededBy: keyVersion,
          });
        }
        await this.audit.logAwait(
          {
            tenantId,
            userId,
            action: 'CREATE',
            resourceType: 'TranscriptIssuerKey',
            resourceId: row.id,
            changes: {
              issuer_id: dto.issuer_id,
              key_version: keyVersion,
              algorithm: 'ed25519',
              supersedes_version: latest?.key_version ?? null,
            },
          },
          { tx },
        );
        return row;
      });
    } catch (error) {
      if (!isUniqueViolation(error)) throw error;
      const raced = await this.prisma.transcript_issuer_keys.findFirst({
        where: { tenant_id: tenantId, intent_id: dto.intent_id },
      });
      if (raced) return assertSameRegistration(raced, dto);
      throw new ConflictException(
        'A concurrent issuer key registration won the version; retry against the new version',
      );
    }
  }

  async revoke(
    tenantId: string,
    userId: string,
    issuerId: string,
    keyVersion: number,
    dto: RevokeIssuerKeyDto,
  ) {
    const replay = await this.prisma.transcript_issuer_key_events.findFirst({
      where: { tenant_id: tenantId, intent_id: dto.intent_id },
    });
    if (replay) return assertSameRevocation(replay, issuerId, keyVersion);
    try {
      return await this.prisma.$transaction(async (tx) => {
        const key = await findKeyVersion(tx, tenantId, issuerId, keyVersion);
        const events = await loadKeyEvents(tx, tenantId, issuerId);
        if (deriveKeyState(events, keyVersion) === 'revoked') {
          throw new ConflictException('This issuer key is already revoked');
        }
        const row = await tx.transcript_issuer_key_events.create({
          data: {
            tenant_id: tenantId,
            issuer_id: issuerId,
            key_version: key.key_version,
            event_kind: 'revoked',
            reason: dto.reason.trim(),
            intent_id: dto.intent_id,
            actor_id: userId,
          },
        });
        await this.audit.logAwait(
          {
            tenantId,
            userId,
            action: 'UPDATE',
            resourceType: 'TranscriptIssuerKey',
            resourceId: key.id,
            changes: {
              issuer_id: issuerId,
              key_version: keyVersion,
              state: 'revoked',
            },
          },
          { tx },
        );
        return row;
      });
    } catch (error) {
      if (!isUniqueViolation(error)) throw error;
      throw new ConflictException(
        'Key revocation intent conflicts with another event',
      );
    }
  }

  /** The versions of one issuer with the state in force. Never returns custody refs. */
  async listKeys(tenantId: string, issuerId: string) {
    const keys = await this.prisma.transcript_issuer_keys.findMany({
      where: { tenant_id: tenantId, issuer_id: issuerId },
      orderBy: { key_version: 'desc' },
      take: 100,
    });
    const events = await loadKeyEvents(this.prisma, tenantId, issuerId);
    return keys.map((key) => ({
      issuer_id: key.issuer_id,
      key_version: key.key_version,
      algorithm: key.algorithm,
      public_key_pem: key.public_key_pem,
      state: deriveKeyState(events, key.key_version),
    }));
  }

  /**
   * The key the issuer may sign with now: the latest version, and only when it is
   * active. A revoked latest version refuses (409); no key at all is also 409.
   */
  async activeSigningKey(tenantId: string, issuerId: string) {
    const latest = await this.prisma.transcript_issuer_keys.findFirst({
      where: { tenant_id: tenantId, issuer_id: issuerId },
      orderBy: { key_version: 'desc' },
    });
    if (!latest) {
      throw new ConflictException({
        code: 'TRANSCRIPT.KEY.UNKNOWN',
        message: 'No issuer key is registered for this issuer',
      });
    }
    const events = await loadKeyEvents(this.prisma, tenantId, issuerId);
    const state: IssuerKeyState = deriveKeyState(events, latest.key_version);
    if (state !== 'active') {
      throw new ConflictException({
        code:
          state === 'revoked'
            ? 'TRANSCRIPT.KEY.REVOKED'
            : 'TRANSCRIPT.KEY.UNKNOWN',
        message: `The latest issuer key version is ${state}; issuance is stopped`,
      });
    }
    return latest;
  }
}
