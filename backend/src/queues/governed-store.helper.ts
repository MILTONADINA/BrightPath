import { Prisma } from '@prisma/client';
import { deny, type Standing } from './governed-standing.guard';

export interface Content {
  subject: string;
  reason: string;
  first?: number;
  second?: number;
  expires?: Date;
}
export interface Version extends Content {
  id: string;
  author: string;
  ordinal: string;
  state: string;
  created: Date;
}
export type Decision = 'PUBLISHED' | 'WITHDRAWN';

/** No client input chooses a relation or supplies the school predicate. */
export function recordStore(tx: Prisma.TransactionClient, scope: Standing) {
  const { family, school, actor } = scope;
  const sql = Prisma.sql;
  const drafts = school
    ? sql`public.school_record_drafts`
    : sql`public.platform_record_drafts`;
  const decisions = school
    ? sql`public.school_hold_publications`
    : sql`public.platform_record_publications`;
  const columns = school ? sql`tenant_id,organization_id,` : Prisma.empty;
  const prefix = school
    ? sql`${school.tenant_id}::uuid,${school.organization_id}::uuid,`
    : Prisma.empty;
  const predicate = sql`family=${family} ${school ? sql`AND tenant_id=${school.tenant_id}::uuid AND organization_id=${school.organization_id}::uuid` : Prisma.empty}`;
  const history = sql`WITH drafts AS NOT MATERIALIZED (SELECT * FROM ${drafts} WHERE ${predicate}),
 decisions AS NOT MATERIALIZED (SELECT * FROM ${decisions} WHERE ${predicate})
 SELECT d.id,d.author,d.subject,d.reason,d.created_at AS created,d.ordinal::text AS ordinal,
 ${school ? sql`d.expires_at AS expires` : sql`d.first_days AS first,d.second_days AS second`},
 COALESCE(p.decision,CASE WHEN EXISTS(SELECT 1 FROM drafts n WHERE n.subject=d.subject AND n.ordinal>d.ordinal) THEN 'SUPERSEDED' ELSE 'DRAFT' END) AS state
 FROM drafts d LEFT JOIN decisions p ON p.draft_id=d.id`;
  return {
    page: (before?: string) =>
      tx.$queryRaw<
        Version[]
      >`${history} ${before ? sql`WHERE d.ordinal<${before}::bigint` : Prisma.empty} ORDER BY d.ordinal DESC LIMIT 26`,
    async version(id: string) {
      const [row] = await tx.$queryRaw<
        Version[]
      >`${history} WHERE d.id=${id}::uuid`;
      if (!row || row.state !== 'DRAFT') deny();
      return row;
    },
    async replay(
      intent: string,
      content?: Content,
      decision?: Decision,
      id?: string,
    ) {
      const [draft] = await tx.$queryRaw<
        Version[]
      >`${history} WHERE d.intent_id=${intent}::uuid AND d.author=${actor}::uuid`;
      const [act] = await tx.$queryRaw<
        { id: string; decision: string }[]
      >`SELECT draft_id AS id,decision FROM ${decisions} WHERE ${predicate} AND intent_id=${intent}::uuid AND actor=${actor}::uuid`;
      if (draft) {
        if (
          !content ||
          draft.subject !== content.subject ||
          draft.reason !== content.reason ||
          draft.first !== content.first ||
          draft.second !== content.second ||
          draft.expires?.getTime() !== content.expires?.getTime()
        )
          deny();
        return { id: draft.id };
      }
      if (act) {
        if (act.id !== id || act.decision !== decision) deny();
        return { id: act.id };
      }
      return null;
    },
    async draft(intent: string, c: Content) {
      const [row] = await tx.$queryRaw<
        { id: string }[]
      >`INSERT INTO ${drafts} (${columns} family,subject,reason,author,intent_id,
   ${school ? sql`target_id,expires_at` : sql`first_days,second_days`}) VALUES (${prefix}${family},${c.subject},${c.reason},${actor}::uuid,${intent}::uuid,
   ${school ? sql`${c.subject}::uuid,${c.expires}` : sql`${c.first},${c.second}`}) RETURNING id`;
      return row;
    },
    async decide(intent: string, row: Version, decision: Decision) {
      await tx.$executeRaw`INSERT INTO ${decisions} (${columns} family,draft_id,actor,author,intent_id,decision) VALUES (${prefix}${family},${row.id}::uuid,${actor}::uuid,${row.author}::uuid,${intent}::uuid,${decision})`;
      return { id: row.id };
    },
  };
}
