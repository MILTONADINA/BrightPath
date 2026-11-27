/**
 * The local Mailpit sink of the self-hosted staging stack
 * (deploy/selfhost/docker-compose.staging.yml: MAIL_SINK_ENABLED=true). The
 * recovery and invitation links exist nowhere else, so a browser journey reads
 * them here, exactly as deploy/selfhost/staging-proofs/bff-recovery.test.mjs
 * and bff-invitation.test.mjs do. The HTTP API is published on loopback only.
 * BP_MAILPIT_URL names another address (default http://127.0.0.1:8025).
 *
 * A link is a bearer secret. Nothing here logs, throws or returns an address,
 * a token or a message body in an error: failures name only what was missing.
 * The sink is never cleared (other journeys may share it); a journey records
 * the messages that already exist for its address and waits for a NEW one.
 */
const MAIL_TIMEOUT_MS = 10_000;
const POLL_MS = 250;

export interface SinkMail {
  id: string;
  subject: string;
  /** Plain-text part, falling back to the HTML part with entities decoded. */
  body: string;
}

interface SinkSummary {
  ID?: string;
  Subject?: string;
  To?: Array<{ Address?: string }>;
}

const sinkBase = () => (process.env.BP_MAILPIT_URL || 'http://127.0.0.1:8025').replace(/\/$/, '');

async function sinkJson(path: string): Promise<Record<string, unknown>> {
  const response = await fetch(`${sinkBase()}${path}`, {
    headers: { Accept: 'application/json' },
    signal: AbortSignal.timeout(MAIL_TIMEOUT_MS),
  });
  if (!response.ok) throw new Error(`the local mail sink answered ${response.status} for ${path.split('/').slice(0, 4).join('/')}`);
  return (await response.json()) as Record<string, unknown>;
}

function addressedTo(summary: SinkSummary, address: string): boolean {
  const wanted = address.trim().toLowerCase();
  return (summary.To ?? []).some((to) => String(to.Address ?? '').toLowerCase() === wanted);
}

async function summariesFor(address: string): Promise<SinkSummary[]> {
  const list = await sinkJson('/api/v1/messages');
  const messages = Array.isArray(list.messages) ? (list.messages as SinkSummary[]) : [];
  return messages.filter((summary) => summary.ID && addressedTo(summary, address));
}

/** The ids of the messages the sink already holds for `address`. */
export async function sinkMessageIds(address: string): Promise<Set<string>> {
  return new Set((await summariesFor(address)).map((summary) => String(summary.ID)));
}

/** Waits for a message to `address` whose id is not in `known`, and returns it in full. */
export async function waitForNewMail(address: string, known: ReadonlySet<string>, timeoutMs = 30_000): Promise<SinkMail> {
  const until = Date.now() + timeoutMs;
  while (Date.now() < until) {
    const fresh = (await summariesFor(address)).find((summary) => !known.has(String(summary.ID)));
    if (fresh) {
      const id = String(fresh.ID);
      const full = await sinkJson(`/api/v1/message/${id}`);
      const text = typeof full.Text === 'string' && full.Text ? full.Text : String(full.HTML ?? '');
      return { id, subject: String(full.Subject ?? ''), body: text.replace(/&amp;/g, '&') };
    }
    await new Promise((resolve) => setTimeout(resolve, POLL_MS));
  }
  throw new Error('no new ceremony mail arrived at the local sink for the expected address');
}

/**
 * Portal-relative recovery link (`/auth/recovery#token=<43 chars>`, backend
 * LINK_PATHS.RECOVERY). The origin of the mail is dropped on purpose: the
 * journey opens the link on the portal under test, and the token only ever
 * travels in the fragment.
 */
export function recoveryLinkOf(mail: Pick<SinkMail, 'body'>): string {
  const found = /(\/auth\/recovery#token=[A-Za-z0-9_-]{43})(?![A-Za-z0-9_-])/.exec(mail.body);
  if (!found) throw new Error('the delivered message carries no recovery link');
  return found[1];
}

/** Portal-relative invitation link (`/accept#t=<64 hex>&purpose=setup`, invitation-setup-link-delivery.adapter.ts). */
export function invitationLinkOf(mail: Pick<SinkMail, 'body'>): string {
  const found = /(\/accept#t=[0-9a-f]{64}&purpose=setup)(?![0-9a-f])/.exec(mail.body);
  if (!found) throw new Error('the delivered message carries no account-setup invitation link');
  return found[1];
}
