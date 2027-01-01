import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  applyOnce,
  intentDigest,
} from '../common/security-content/governed-record.helper';
import { securityIntentConflict } from './security-governance-conflict.helper';
import {
  auditGovernedRecord,
  pageByField,
  schoolScope,
  type PageQuery,
} from './security-governance.helper';
import { SecurityGovernanceAccess } from './security-governance-access.service';
import { hasFreshFactor, requireFreshFactor } from './security-step-up.helper';
import type { SecurityActor } from './security-operations.helper';
import {
  latestEntryProcedureVersion,
  publishEntryProcedure,
} from './security-entry-procedure-publish.helper';
import { latestVisitorProcedure } from './security-visitor-entries.helper';

const FAMILY = 'security.entry_procedures';
const CAPABILITY = ['security.visitor.record'] as const;

export interface EntryProcedureDraftInput {
  intent_id: string;
  reason: string;
  required_fields: Array<'id_document_number' | 'phone' | 'email'>;
  retention_class: string;
  day_boundary_minutes: number;
}

/** Feature 33 FR-029: the lifecycle of the visitor entry procedure. */
@Injectable()
export class SecurityEntryProceduresService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: SecurityGovernanceAccess,
  ) {}

  async draft(actor: SecurityActor, input: EntryProcedureDraftInput) {
    await this.access.requireCapability(actor, CAPABILITY);
    const scope = schoolScope(actor);
    const content = {
      required_fields: [...new Set(input.required_fields)].sort(),
      retention_class: input.retention_class.trim(),
      day_boundary_minutes: input.day_boundary_minutes,
      reason: input.reason,
    };
    const digest = intentDigest('entry-procedure.draft', {
      ...scope,
      actor: actor.userId,
      content,
    });
    return applyOnce({
      digest,
      find: () =>
        this.prisma.security_entry_procedure_drafts.findFirst({
          where: { ...scope, intent_id: input.intent_id },
        }),
      collided: securityIntentConflict,
      effect: () =>
        this.prisma.$transaction(async (tx) => {
          await this.access.requireCapability(actor, CAPABILITY);
          const draft = await tx.security_entry_procedure_drafts.create({
            data: {
              ...scope,
              ...content,
              base_version: await latestEntryProcedureVersion(tx, actor),
              drafted_by: actor.userId,
              intent_id: input.intent_id,
              request_digest: digest,
              created_at: new Date(),
            },
          });
          await auditGovernedRecord(
            tx,
            actor,
            'security.entry_procedure.drafted',
            'SecurityEntryProcedureDraft',
            draft.id,
          );
          return draft;
        }),
    });
  }

  async publish(
    actor: SecurityActor,
    draftId: string,
    body: { intent_id: string; reason: string },
  ) {
    await requireFreshFactor(this.prisma, actor.userId, actor.sessionId);
    await this.access.requirePublisher(actor, FAMILY);
    return publishEntryProcedure(
      this.prisma,
      actor,
      draftId,
      body,
      new Date(),
      async (tx) => {
        await requireFreshFactor(tx, actor.userId, actor.sessionId);
        await this.access.requirePublisher(actor, FAMILY, tx);
      },
    );
  }

  async listDrafts(actor: SecurityActor, query: PageQuery) {
    await this.access.requireReader(actor, FAMILY, CAPABILITY);
    const scope = schoolScope(actor);
    const page = await pageByField(
      query,
      'created_at',
      (id) =>
        this.prisma.security_entry_procedure_drafts.findFirst({
          where: { ...scope, id },
        }),
      (after, orderBy, take) =>
        this.prisma.security_entry_procedure_drafts.findMany({
          where: { ...scope, ...after },
          orderBy,
          take,
        }),
    );
    const published =
      await this.prisma.security_entry_procedure_publications.findMany({
        where: { ...scope, draft_id: { in: page.data.map((d) => d.id) } },
        take: 100,
      });
    const done = new Set(published.map((p) => p.draft_id));
    return {
      ...page,
      data: page.data.map((d) => ({ ...d, published: done.has(d.id) })),
    };
  }

  /** Every published version of the school, newest first. */
  async listVersions(actor: SecurityActor, query: PageQuery) {
    await this.access.requireReader(actor, FAMILY, CAPABILITY);
    const scope = schoolScope(actor);
    return pageByField(
      query,
      'version',
      (id) =>
        this.prisma.security_entry_procedures.findFirst({
          where: { ...scope, id },
        }),
      (after, orderBy, take) =>
        this.prisma.security_entry_procedures.findMany({
          where: { ...scope, ...after },
          orderBy,
          take,
        }),
    );
  }

  /** What the visitor register uses now, or the explicit not-available state. */
  async inForce(actor: SecurityActor) {
    await this.access.requireReader(actor, FAMILY, CAPABILITY);
    const procedure = await latestVisitorProcedure(this.prisma, actor);
    return { available: procedure !== null, procedure };
  }
}
