import { Injectable } from '@nestjs/common';
import type { RedirectAllowlistService } from '../../../../common/security-content/redirect-allowlist.service';
import {
  admitPortalReturnTarget,
  isRedirectRefusal,
} from '../../../../common/security-content/return-target.helper';
import type {
  SystemEmailContext,
  SystemEmailResolution,
  SystemEmailResolver,
} from '../system-email-boundary.types';
import { signupResumeGeneration } from './signup-resume-generation.helper';
import {
  SIGNUP_RESUME_LINK_SUBJECT,
  SIGNUP_RESUME_LINK_TEMPLATE_VERSION,
  SIGNUP_RESUME_PATH,
  signupResumeLinkContent,
  signupResumeLinkUrl,
} from './signup-resume-link.template';

export const SIGNUP_RESUME_LINK_PURPOSE = 'SIGNUP_RESUME_LINK';
/**
 * A NULL expires_at means the row stores no expiry at all (the existing
 * caller treats such an intent as live). Eligibility is then unbounded, and
 * this is the honest representation of that fact — inventing a horizon here
 * would be a retention/policy decision this resolver has no authority for.
 */
const UNBOUNDED_ELIGIBILITY = new Date(8.64e15);
const MAILBOX = /^[^\s@<>,;\r\n]+@[^\s@<>,;\r\n]+\.[^\s@<>,;\r\n]+$/;
const MAX_TOKEN_LENGTH = 512;

/** Exact server-owned source row; no request field supplies any of these. */
export interface SignupResumeSourceRow {
  readonly id: string;
  readonly email: string;
  readonly full_name: string;
  readonly token: string;
  readonly status: string;
  readonly expires_at: Date | null;
  /** Explicit resend stamp written by the caller; its generation anchor. */
  readonly updated_at: Date;
}

export interface SignupResumeSource {
  readonly signup_intents: {
    findFirst(args: {
      readonly where: {
        readonly id: string;
        readonly status: string;
        OR: Array<
          { readonly expires_at: null } | { readonly expires_at: { gt: Date } }
        >;
      };
    }): Promise<SignupResumeSourceRow | null>;
  };
}

/**
 * SIGNUP_RESUME_LINK source adapter (ESE-01).
 *
 * Authority is the pending, unexpired signup intent row and the exact
 * redirect-allowlisted portal return target — never the request payload, a
 * mailbox supplied by the caller, or a link that merely looks like ours.
 */
@Injectable()
export class SignupResumeLinkResolver implements SystemEmailResolver {
  constructor(
    private readonly source: SignupResumeSource,
    private readonly redirects: Pick<
      RedirectAllowlistService,
      'assertRedirectAllowed'
    >,
    private readonly portalBaseUrl: () => string,
  ) {}

  async resolve(
    context: SystemEmailContext,
  ): Promise<SystemEmailResolution | null> {
    if (context.purpose !== SIGNUP_RESUME_LINK_PURPOSE) return null;
    const now = new Date();
    const row = await this.source.signup_intents.findFirst({
      where: {
        id: context.issuanceId,
        status: 'pending',
        OR: [{ expires_at: null }, { expires_at: { gt: now } }],
      },
    });
    // Reloaded row is re-checked here too: a datastore that returns a
    // consumed, expired or malformed row still authorises nothing.
    if (!row || !this.isLive(row, now)) return null;
    // The resend stamp, not a constant: an explicit resend is a new generation.
    let generation: number;
    try {
      generation = signupResumeGeneration(row.updated_at);
    } catch {
      return null;
    }
    const target = await this.admittedTarget(now);
    if (!target) return null;
    const resumeUrl = signupResumeLinkUrl(target.base, row.token, row.email);
    const content = signupResumeLinkContent(row.full_name, resumeUrl);
    return {
      purpose: SIGNUP_RESUME_LINK_PURPOSE,
      issuanceId: row.id,
      sourceId: row.id,
      generation,
      expiresAt: row.expires_at ?? UNBOUNDED_ELIGIBILITY,
      admitted: true,
      recipient: row.email,
      subject: SIGNUP_RESUME_LINK_SUBJECT,
      html: content.html,
      text: content.text,
      origin: target.origin,
      templateVersion: SIGNUP_RESUME_LINK_TEMPLATE_VERSION,
    };
  }

  private isLive(row: SignupResumeSourceRow, now: Date): boolean {
    return (
      row.status === 'pending' &&
      row.updated_at instanceof Date &&
      Number.isFinite(row.updated_at.getTime()) &&
      typeof row.token === 'string' &&
      row.token.length > 0 &&
      row.token.length <= MAX_TOKEN_LENGTH &&
      typeof row.email === 'string' &&
      MAILBOX.test(row.email) &&
      (row.expires_at === null ||
        (row.expires_at instanceof Date &&
          row.expires_at.getTime() > now.getTime()))
    );
  }

  /** The exact allowlisted portal origin plus the URL admitted for it. */
  private async admittedTarget(
    now: Date,
  ): Promise<{ base: string; origin: string } | null> {
    try {
      const base = await admitPortalReturnTarget(
        this.redirects,
        this.portalBaseUrl(),
        SIGNUP_RESUME_PATH,
        now,
      );
      const url = new URL(base);
      if (url.protocol !== 'https:' || url.username || url.password)
        return null;
      return { base, origin: url.origin };
    } catch (error) {
      // A refused target sends nothing; any other failure stays visible.
      if (isRedirectRefusal(error)) return null;
      throw error;
    }
  }
}
