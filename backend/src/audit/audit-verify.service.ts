import { Inject, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  AUDIT_GENESIS_HASH,
  auditChainScope,
  auditManifestIntact,
  type AuditCheckpointRef,
  type AuditExportManifest,
  type AuditVerification,
} from '../common/graph-security-audit-policy-helper';
import {
  AUDIT_CHECKPOINT_MIRROR,
  AUDIT_CHECKPOINT_SIGNER,
  type AuditCheckpointMirror,
  type AuditCheckpointSigner,
} from './audit-checkpoint.port';
import {
  latestAuditCheckpoint,
  readChainHead,
  sealPendingAuditFacts,
  writeAuditCheckpoint,
} from './audit-chain.helper';
import { verifyAuditCohort } from './audit-export-stream.helper';
import { AuditIntegrityAlertService } from './audit-integrity-alert.service';
import { auditExportNotFound } from './audit-export.helper';

/** NFR: one verifier call covers at most 100,000 facts (60 s budget). */
export const AUDIT_VERIFY_MAX_RANGE = 100_000;

/**
 * FR-006 / FR-008 verification of an exported manifest against the live
 * store, of a live range after a backup/restore, and the scheduled pass that
 * detects a mutated retained fact. The checkpoint used is the independently
 * held copy from the write-once mirror, never only the primary database's.
 */
@Injectable()
export class AuditVerifyService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(AUDIT_CHECKPOINT_SIGNER) private readonly signer: AuditCheckpointSigner,
    @Inject(AUDIT_CHECKPOINT_MIRROR) private readonly mirror: AuditCheckpointMirror,
    private readonly alerts: AuditIntegrityAlertService,
  ) {}

  private verifySig = (payload: string, signature: string) =>
    this.signer.verify(payload, signature);

  /** The mirrored copy of the latest checkpoint; a mismatch is a break. */
  private async independentCheckpoint(
    tenantId: string,
  ): Promise<AuditCheckpointRef | null | 'MISMATCH'> {
    const local = await latestAuditCheckpoint(this.prisma, tenantId);
    if (!local) return null;
    const held = await this.mirror.get(local.chain_scope, local.through_sequence);
    if (!held) return 'MISMATCH';
    const parsed = JSON.parse(held) as Omit<AuditCheckpointRef, 'id'>;
    if (parsed.head_hash !== local.head_hash || parsed.signature !== local.signature) {
      return 'MISMATCH';
    }
    return { ...parsed, id: local.id };
  }

  async verifyLiveRange(
    tenantId: string,
    from: number,
    through: number,
    mode: 'SCHEDULED' | 'ON_DEMAND' = 'ON_DEMAND',
  ): Promise<AuditVerification> {
    const head = await readChainHead(this.prisma, tenantId);
    const last = Math.min(through, head.lastSequence, from + AUDIT_VERIFY_MAX_RANGE - 1);
    const checkpoint = await this.independentCheckpoint(tenantId);
    let result: AuditVerification;
    if (checkpoint === 'MISMATCH') {
      result = { status: 'BROKEN', break_class: 'CHECKPOINT_INVALID', sequence: null, index: null };
    } else if (checkpoint && checkpoint.through_sequence > head.lastSequence) {
      // The store is behind the independently held checkpoint: a restore to
      // an older state or a truncated tail (Edge Cases: rollback detected).
      result = { status: 'BROKEN', break_class: 'ROLLBACK', sequence: head.lastSequence + 1, index: null };
    } else if (last < from) {
      result = { status: 'VERIFIED', fact_count: 0, head_hash: head.lastHash };
    } else {
      const pseudo = {
        first_sequence: from,
        last_sequence: last,
        first_prev_hash: from === 1 ? AUDIT_GENESIS_HASH : null,
        head_hash: last === head.lastSequence ? head.lastHash : null,
        fact_count: last - from + 1,
        completeness: 'COMPLETE',
      } as unknown as AuditExportManifest;
      const inRange =
        checkpoint && checkpoint.through_sequence >= from && checkpoint.through_sequence <= last
          ? checkpoint
          : null;
      result = await verifyAuditCohort(
        this.prisma,
        pseudo,
        { tenantId, schoolScoped: false, schoolId: null, windowStart: new Date(0), windowEnd: new Date(8.64e15) },
        inRange,
        this.verifySig,
        'LIVE',
      );
    }
    await this.alerts.recordRun(tenantId, mode, { from, through: last }, result);
    return result;
  }

  /** Verifies a downloaded manifest: its signature, then the live cohort. */
  async verifyManifest(tenantId: string, manifest: AuditExportManifest) {
    if (manifest.tenant_id !== tenantId || manifest.chain_scope !== auditChainScope(tenantId)) {
      throw auditExportNotFound();
    }
    if (!auditManifestIntact(manifest, this.verifySig)) {
      const broken: AuditVerification = {
        status: 'BROKEN',
        break_class: 'MANIFEST_MISMATCH',
        sequence: null,
        index: null,
      };
      await this.alerts.recordBreak(tenantId, 'ON_DEMAND', broken, manifest);
      return broken;
    }
    const scope = {
      tenantId,
      schoolScoped: false,
      schoolId: null,
      windowStart: new Date(manifest.window_start),
      windowEnd: new Date(manifest.window_end),
    };
    const result = await verifyAuditCohort(this.prisma, manifest, scope, null, this.verifySig);
    await this.alerts.recordBreak(tenantId, 'ON_DEMAND', result, manifest);
    if (result.status === 'BROKEN') return result;
    const head = await readChainHead(this.prisma, tenantId);
    const cp = await this.independentCheckpoint(tenantId);
    if (cp === 'MISMATCH') {
      return { status: 'BROKEN', break_class: 'CHECKPOINT_INVALID', sequence: null, index: null } as const;
    }
    if (cp && cp.through_sequence > head.lastSequence) {
      return { status: 'BROKEN', break_class: 'ROLLBACK', sequence: head.lastSequence + 1, index: null } as const;
    }
    return result;
  }

  /**
   * One scheduled pass (detection SLO: every 15 minutes, provisional LB-33):
   * seal, checkpoint when custody exists, then verify the next bounded window
   * of the chain, wrapping to the start so every retained fact is re-checked.
   */
  async runScheduledPass(tenantId: string): Promise<AuditVerification> {
    await sealPendingAuditFacts(this.prisma, tenantId);
    await writeAuditCheckpoint(this.prisma, this.signer, this.mirror, tenantId).catch(() => null);
    const lastRun = await this.prisma.audit_verification_runs.findFirst({
      where: { chain_scope: auditChainScope(tenantId), tenant_id: tenantId, mode: 'SCHEDULED' },
      orderBy: { created_at: 'desc' },
      select: { through_sequence: true },
    });
    const head = await readChainHead(this.prisma, tenantId);
    const next = lastRun ? Number(lastRun.through_sequence) + 1 : 1;
    const from = next > head.lastSequence ? 1 : next;
    return this.verifyLiveRange(tenantId, from, head.lastSequence, 'SCHEDULED');
  }
}
