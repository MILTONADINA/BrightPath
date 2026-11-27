/**
 * Slice C: one purpose-bound resolution for an emailed ceremony link.
 *
 * Authority is loaded from the server, never from request input: the durable
 * `bff_ceremony_links` row named by the issuance id supplies the purpose, the
 * identity, the approved origin and the expiry; `auth.users` supplies the live
 * identity mailbox; the link itself is only the secret held in process for
 * exactly this issuance. Anything missing — unknown, superseded, consumed,
 * expired, foreign purpose, unapproved origin, lost secret, mailbox gone —
 * yields null, so the boundary denies and no provider is called.
 *
 * One live link row is one delivery generation: a re-issue supersedes the row
 * and creates a new one, so this source admits exactly one effect at
 * generation 0 (the store's (purpose, source_id, generation) reservation then
 * makes transport replays resolve to that effect instead of a second send).
 */
import { Prisma } from '@prisma/client';
import type { PrismaService } from '../../../../prisma/prisma.service';
import type {
  SystemEmailContext,
  SystemEmailResolution,
} from '../system-email-boundary.types';
import type { SystemEmailPurpose } from '../system-email-issuance.types';
import type { SystemEmailLinkCustody } from '../system-email-link-custody.helper';

export type CeremonyLinkPurpose = 'RECOVERY' | 'SETUP';

export interface CeremonyLinkTemplate {
  readonly templateVersion: string;
  readonly subject: string;
  readonly lead: string;
}

export interface CeremonyLinkMessage {
  readonly subject: string;
  readonly text: string;
  /** No HTML part: the single-use URL stays in the text body only. */
  readonly html: string;
}

export interface CeremonyLinkSourceRow {
  readonly id: string;
  readonly user_id: string;
  readonly purpose: string;
  readonly origin: string;
  readonly expires_at: Date;
  readonly consumed_at: Date | null;
  readonly invalidated_at: Date | null;
}

export type CeremonyLinkSourceDb = Pick<
  PrismaService,
  'bff_ceremony_links' | '$queryRaw'
>;

export interface CeremonyLinkResolutionDeps {
  readonly db: CeremonyLinkSourceDb;
  readonly custody: Pick<SystemEmailLinkCustody, 'take'>;
  readonly now?: () => number;
}

export interface CeremonyLinkResolutionInput {
  readonly purpose: SystemEmailPurpose;
  readonly ceremonyPurpose: CeremonyLinkPurpose;
  readonly template: CeremonyLinkTemplate;
  readonly context: SystemEmailContext;
  readonly deps: CeremonyLinkResolutionDeps;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAILBOX = /^[^\s@<>,;\r\n]+@[^\s@<>,;\r\n]+\.[^\s@<>,;\r\n]+$/;
const FOOTER =
  'The link works once and expires soon. If you did not ask for it, ignore this message.';

export function ceremonyLinkMessage(
  template: CeremonyLinkTemplate,
  url: string,
): CeremonyLinkMessage {
  return {
    subject: template.subject,
    text: [template.lead, url, '', FOOTER].join('\n'),
    html: '',
  };
}

function approvedHttpsLink(url: string, origin: string): boolean {
  try {
    const parsed = new URL(url);
    const expected = new URL(origin);
    return (
      parsed.protocol === 'https:' &&
      expected.protocol === 'https:' &&
      parsed.origin === expected.origin &&
      !parsed.username &&
      !parsed.password
    );
  } catch {
    return false;
  }
}

async function liveMailbox(
  db: CeremonyLinkSourceDb,
  userId: string,
): Promise<string | null> {
  const rows = await db.$queryRaw<Array<{ email: string | null }>>(Prisma.sql`
    SELECT email FROM auth.users
     WHERE id = ${userId}::uuid
       AND deleted_at IS NULL AND is_anonymous = false AND is_sso_user = false
       AND (banned_until IS NULL OR banned_until <= now())
     LIMIT 2`);
  if (!Array.isArray(rows) || rows.length !== 1) return null;
  const email = rows[0]?.email;
  return typeof email === 'string' && MAILBOX.test(email) ? email : null;
}

export async function resolveCeremonyLinkEmail(
  input: CeremonyLinkResolutionInput,
): Promise<SystemEmailResolution | null> {
  const { purpose, ceremonyPurpose, template, context, deps } = input;
  if (context.purpose !== purpose) return null;
  const url = deps.custody.take(context.issuanceId);
  if (!url) return null;
  const nowMs = (deps.now ?? Date.now)();
  let row: CeremonyLinkSourceRow | null;
  try {
    row = await deps.db.bff_ceremony_links.findUnique({
      where: { id: context.issuanceId },
      select: {
        id: true,
        user_id: true,
        purpose: true,
        origin: true,
        expires_at: true,
        consumed_at: true,
        invalidated_at: true,
      },
    });
  } catch {
    return null;
  }
  if (
    !row ||
    row.purpose !== ceremonyPurpose ||
    row.consumed_at !== null ||
    row.invalidated_at !== null ||
    !UUID.test(row.user_id) ||
    !(row.expires_at.getTime() > nowMs) ||
    !approvedHttpsLink(url, row.origin)
  )
    return null;
  let recipient: string | null;
  try {
    recipient = await liveMailbox(deps.db, row.user_id);
  } catch {
    return null;
  }
  if (!recipient) return null;
  const message = ceremonyLinkMessage(template, url);
  return {
    purpose,
    issuanceId: context.issuanceId,
    sourceId: row.id,
    generation: 0,
    expiresAt: row.expires_at,
    admitted: true,
    recipient,
    subject: message.subject,
    html: message.html,
    text: message.text,
    origin: row.origin,
    templateVersion: template.templateVersion,
  };
}
