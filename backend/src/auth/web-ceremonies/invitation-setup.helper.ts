import { namesOperatorGrant } from '../role-grants/platform-grant-ending.helper';
import { Prisma } from '@prisma/client';
import type { PrismaService } from '../../prisma/prisma.service';
import {
  hashInvitationToken,
  matchesInvitationContactDigest,
  normaliseInvitationContact,
} from '../../identity/identity-invitation-token.helper';
import { INVITATION_REFUSAL_FLOOR_MS } from '../../identity/identity-invitation-accept.helper';
import { PasswordPolicy } from '../password-policy';
import {
  ceremonyLinkInvalid,
  ceremonyUnavailable,
  passwordPolicyRejected,
} from './ceremony-errors.helper';
import {
  CEREMONY_SIGNALS,
  type CeremonySignalSink,
} from './ceremony-signals.helper';

/**
 * Feature 21 US-21.3 / feature 05 US-05.3 / feature 96 BR-02, OWNER-INVITE-001
 * Option A: the setup step of an invitation.
 *
 * Issuing an invitation creates no provider user and no role. The emailed link
 * is the ACCOUNT_SETUP ceremony URL carrying the invitation's own single-use
 * token as its only secret: the invitation row is the hashed, 72-hour,
 * contact-bound capability, so the setup step needs no second stored link.
 *
 * On a live invitation the setup step creates the provider subject for the
 * invited address when none exists (GoTrue admin create with email_confirm,
 * because possession of the mailed link is the proof) and sets the password in
 * the same provider call. When a subject with that address already exists the
 * step sets nothing and answers exactly as for a created subject: it never
 * links by matching a contact and never changes another account's password.
 *
 * Every refusal (unknown, expired, consumed, revoked, wrong contact) is the one
 * generic invalid-link error, padded to the invitation refusal floor (FR-026),
 * so an invitee cannot tell the reasons apart. A provider or storage failure is
 * the one generic unavailable error. Nothing here logs or returns an address,
 * token or subject id.
 */
export const INVITATION_SETUP_TOKEN = /^[0-9a-f]{64}$/;

/**
 * Minimum duration of a successful setup. A created subject waits for the
 * provider while an existing one does not; both successes are padded to this
 * floor so the answer's timing does not reveal whether the address already had
 * an account (US-21.3 "answers exactly as for a created subject").
 */
export const INVITATION_SETUP_SUCCESS_FLOOR_MS = 1000;

/** True when the value is an invitation token (the ACCOUNT_SETUP reference). */
export function isInvitationSetupToken(value: unknown): value is string {
  return typeof value === 'string' && INVITATION_SETUP_TOKEN.test(value);
}

type Db = Pick<
  PrismaService,
  'identity_invitations' | 'profiles' | 'access_grants' | '$queryRaw'
>;

/** The one operation this ceremony needs from the provider boundary. */
export interface InvitationSubjectPort {
  /** email_confirm: possession of the emailed link is the proof of the address. */
  createEmailPasswordSubject(input: {
    email: string;
    password: string;
    /** Server-reserved invitation claim id; never caller-selected. */
    subjectId?: string;
  }): Promise<{ subjectId: string }>;
}

export interface InvitationSetupDeps {
  readonly db: Db;
  readonly provider: InvitationSubjectPort;
  readonly signals: CeremonySignalSink;
  readonly now?: () => number;
  /** FR-026 floor; tests inject 0. Never read from the environment. */
  readonly refusalFloorMs?: number;
  /** Success floor; tests inject 0. Never read from the environment. */
  readonly successFloorMs?: number;
  readonly monotonicNow?: () => number;
}

export interface InvitationSetupInput {
  readonly token: string;
  readonly contactEmail: string;
  readonly newPassword: string;
}

interface PendingInvitation {
  id: string;
  state: string;
  expires_at: Date;
  intended_contact_digest: string;
}

async function padToFloor(
  startedAt: number,
  floorMs: number,
  now: () => number,
): Promise<void> {
  for (let attempt = 0; attempt < 4; attempt += 1) {
    const remaining = floorMs - (now() - startedAt);
    if (remaining <= 0) return;
    await new Promise<void>((resolve) =>
      setTimeout(resolve, Math.ceil(remaining)),
    );
  }
}

export class InvitationSetupCeremony {
  private readonly now: () => number;

  constructor(private readonly deps: InvitationSetupDeps) {
    this.now = deps.now ?? Date.now;
  }

  /**
   * Complete the setup step for one live invitation token. Idempotent from the
   * caller's side: a retry after a lost response finds the subject already
   * created, sets nothing and answers the same success.
   */
  async complete(input: InvitationSetupInput): Promise<void> {
    if (!isInvitationSetupToken(input.token)) throw ceremonyLinkInvalid();
    if (!PasswordPolicy.validate(input.newPassword).valid) {
      throw passwordPolicyRejected();
    }
    const clock =
      this.deps.monotonicNow ?? (() => globalThis.performance.now());
    const floorMs = this.deps.refusalFloorMs ?? INVITATION_REFUSAL_FLOOR_MS;
    // FR-026: the clock starts before the lookup; no refusal returns sooner.
    const startedAt = clock();
    const refuse = async (reason: string, ref?: string): Promise<never> => {
      try {
        this.deps.signals.emit({
          signal: CEREMONY_SIGNALS.CLAIM_REJECTED,
          ceremony: 'ACCOUNT_SETUP',
          reason,
          ...(ref ? { ref } : {}),
        });
        return await Promise.reject(ceremonyLinkInvalid());
      } finally {
        await padToFloor(startedAt, floorMs, clock);
      }
    };

    let row: PendingInvitation | null;
    try {
      row = await readInvitationSetupClaim(this.deps.db, input.token);
    } catch {
      throw ceremonyUnavailable();
    }
    if (!row) return refuse('UNKNOWN_INVITATION');

    // Every check runs for every resolved row, so the work does not end
    // earlier for one refusal reason than for another (FR-026).
    let contactMatches = false;
    try {
      contactMatches = matchesInvitationContactDigest(
        row.intended_contact_digest,
        normaliseInvitationContact(input.contactEmail),
      );
    } catch {
      // A missing contact key refuses like any other invalid link.
    }
    const live = row.state === 'pending';
    const unexpired = row.expires_at.getTime() > this.now();
    if (!live)
      return refuse(row.state === 'revoked' ? 'REVOKED' : 'CONSUMED', row.id);
    if (!unexpired) return refuse('EXPIRED', row.id);
    if (!contactMatches) return refuse('CONTACT_MISMATCH', row.id);

    const successFloorMs =
      this.deps.successFloorMs ?? INVITATION_SETUP_SUCCESS_FLOOR_MS;
    try {
      // Existing subject: no credential is set and no account is linked by
      // contact. Its profile is ensured below so a retry after a lost
      // profile write converges.
      const subjectId =
        (await this.existingSubject(input.contactEmail)) ??
        (await this.createSubject(input));
      await this.ensureProfile(subjectId, input.contactEmail);
    } finally {
      await padToFloor(startedAt, successFloorMs, clock);
    }
  }

  /**
   * Create the subject. A concurrent setup for the same address may win the
   * create; the subject then exists and this call converges on it instead of
   * answering unavailable.
   */
  private async createSubject(input: InvitationSetupInput): Promise<string> {
    try {
      const created = await this.deps.provider.createEmailPasswordSubject({
        email: normaliseInvitationContact(input.contactEmail),
        password: input.newPassword,
      });
      return created.subjectId;
    } catch {
      const raced = await this.existingSubject(input.contactEmail);
      if (raced) return raced;
      // Provider text and a rejected key look the same.
      throw ceremonyUnavailable();
    }
  }

  /**
   * The acceptance transaction binds the tenant on the profile row, so the
   * subject needs a tenant-less profile before the invitee can accept. Creates
   * only a missing row; never changes an existing profile.
   */
  private async ensureProfile(
    subjectId: string,
    contactEmail: string,
  ): Promise<void> {
    try {
      await ensureInvitationSetupProfile(this.deps.db, subjectId, contactEmail);
    } catch {
      throw ceremonyUnavailable();
    }
  }

  /**
   * The provider subject for this exact address, or null when none exists.
   * INV-SEC-119: looked up by the same canonical contact the digest matched and
   * the create uses, never the raw typed variant.
   */
  private async existingSubject(email: string): Promise<string | null> {
    const contact = normaliseInvitationContact(email);
    try {
      const rows = await this.deps.db.$queryRaw<
        Array<{ id: string }>
      >(Prisma.sql`
        SELECT id FROM auth.users WHERE lower(email) = lower(${contact}::text)
          AND deleted_at IS NULL AND is_anonymous = false AND is_sso_user = false
        LIMIT 2`);
      return rows.length === 1 ? rows[0].id : null;
    } catch {
      // Same generic failure for every input: no identity oracle.
      throw ceremonyUnavailable();
    }
  }
}

/** Hash-capability lookup shared by setup callers; never takes a caller scope. */
export function readInvitationSetupClaim(
  db: Pick<PrismaService, 'identity_invitations'>,
  token: string,
) {
  return db.identity_invitations.findUnique({
    where: { token_hash: hashInvitationToken(token) },
    select: {
      id: true,
      tenant_id: true,
      state: true,
      expires_at: true,
      intended_contact_digest: true,
      setup_claim_subject_id: true,
      consumed_by_subject: true,
      purpose: true,
    },
  });
}

/** The subject must already be proven by the caller's invitation claim. */
export async function ensureInvitationSetupProfile(
  db: Pick<PrismaService, 'profiles' | 'access_grants'>,
  subjectId: string,
  contactEmail: string,
) {
  // INV-AUTHZ-355: no profile is made for an account an operator grant names;
  // the accept then refuses like any other, and nothing comes alive.
  if (await namesOperatorGrant(db, subjectId)) {
    const held = await db.profiles.findUnique({
      where: { id: subjectId },
      select: { id: true },
    });
    if (!held) return;
  }
  await db.profiles.upsert({
    where: { id: subjectId },
    update: {},
    create: {
      id: subjectId,
      tenant_id: null,
      email: normaliseInvitationContact(contactEmail),
      email_verified: true,
      status: 'active',
    },
  });
}
