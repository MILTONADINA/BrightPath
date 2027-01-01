import { Inject, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  NAMED_APPROVER,
  type NamedApproverPort,
} from '../../approver-grants/named-approver.service';
import { PrismaService } from '../../prisma/prisma.service';
import {
  refuse,
  withAccessAuthority,
  type AccessActor,
} from './access-governance';
import {
  decisions,
  draftFields,
  draftInput,
  newest,
  publication,
  scoped,
  type AccessDraft,
  type AccessProposal,
} from './access-store';
import { checkTarget, issueRecord } from './access-target';

type Receipt = { id: string };
interface Review extends AccessDraft {
  published: string | null;
  replay: boolean;
  latest: boolean;
  expired: boolean;
}

@Injectable()
export class LmsAccessDecisions {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(NAMED_APPROVER) private readonly approvers: NamedApproverPort,
  ) {}

  draft(a: AccessActor, p: AccessProposal) {
    return this.prisma.$transaction((tx) =>
      withAccessAuthority(tx, this.approvers, a, async (start) => {
        if (
          !(Date.parse(p.from) < Date.parse(p.until)) ||
          ![p.intentId, p.reason, p.content, p.evidence, p.provenance].every(
            (v) => v.trim(),
          )
        )
          refuse('INVALID_DECISION');
        const input = draftInput(a, p);
        const [candidate] = await tx.$queryRaw<
          (AccessDraft & { previous: string | null; matches: boolean })[]
        >(Prisma.sql`
        WITH proposed AS (${input})
        SELECT p.*, d.id AS previous,
          (SELECT ROW(${draftFields}) FROM proposed) IS NOT DISTINCT FROM
          (SELECT ROW(${draftFields}) FROM public.lms_access_drafts old
            WHERE old.tenant_id=p.tenant_id AND old.organization_id=p.organization_id AND old.id=d.id) AS matches
        FROM proposed p LEFT JOIN public.lms_access_drafts d ON d.tenant_id=p.tenant_id AND d.organization_id=p.organization_id
          AND d.intent_id=p.intent_id AND d.operation_id=p.operation_id`);
        if (!candidate) refuse('INVALID_DECISION');
        if (candidate.previous) {
          if (!candidate.matches) refuse('INTENT_CONFLICT');
          return { id: candidate.previous };
        }
        await checkTarget(tx, a, candidate);
        start();
        const [receipt] = await tx.$queryRaw<Receipt[]>(Prisma.sql`
        WITH proposed AS (${input})
        INSERT INTO public.lms_access_drafts (${draftFields},version_no)
        SELECT p.*,1+COALESCE((SELECT max(d.version_no) FROM public.lms_access_drafts d
          WHERE ${scoped(a)} AND d.target_kind=p.target_kind AND d.student_id IS NOT DISTINCT FROM p.student_id
            AND d.material_id IS NOT DISTINCT FROM p.material_id AND d.guardian_user_id IS NOT DISTINCT FROM p.guardian_user_id),0)
        FROM proposed p RETURNING id`);
        if (!receipt) throw new Error('Missing access draft receipt');
        return receipt;
      }),
    );
  }

  publish(a: AccessActor, p: { draftId: string; intentId: string }) {
    return this.prisma.$transaction((tx) =>
      withAccessAuthority(tx, this.approvers, a, async (start) => {
        const [draft] = await tx.$queryRaw<Review[]>(Prisma.sql`
        SELECT d.*, ${newest} AS latest, d.effective_until<=statement_timestamp() AS expired,
          pub.id AS published,(pub.actor_id=${a.userId}::uuid AND pub.intent_id=${p.intentId} AND pub.draft_id=d.id) AS replay
        FROM public.lms_access_drafts d LEFT JOIN ${decisions} pub ON pub.tenant_id=d.tenant_id AND pub.organization_id=d.organization_id
          AND (pub.draft_id=d.id OR pub.intent_id=${p.intentId})
        WHERE ${scoped(a)} AND d.id=${p.draftId}::uuid LIMIT 1`);
        if (!draft) refuse('BASE_VERSION_STALE');
        if (!draft.drafter_id || draft.drafter_id === a.userId.toLowerCase())
          refuse('SELF_APPROVAL_DENIED');
        if (draft.published) {
          if (!draft.replay) refuse('INTENT_CONFLICT');
          return { id: draft.published };
        }
        if (!draft.latest || draft.expired) refuse('BASE_VERSION_STALE');
        if (
          !(await this.approvers.isNamedApprover(
            a.schoolId,
            a.family,
            draft.drafter_id,
            tx,
          ))
        )
          refuse('DRAFTER_NOT_FOUND');
        await checkTarget(tx, a, draft);
        const record = await issueRecord(tx, a, draft, start);
        start();
        const [receipt] = await tx.$queryRaw<Receipt[]>(
          publication(a, draft, p.intentId, record),
        );
        if (!receipt) throw new Error('Missing access decision receipt');
        return receipt;
      }),
    );
  }
}
