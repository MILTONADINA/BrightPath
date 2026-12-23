import {
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service';
import { EmailService } from '../communication/email/email.service';
import { RedirectAllowlistService } from '../common/security-content/redirect-allowlist.service';
import {
  admitPortalReturnTarget,
  isRedirectRefusal,
} from '../common/security-content/return-target.helper';
import { signupResumeResendStamp } from '../communication/email/system-email/resolvers/signup-resume-generation.helper';
import {
  SIGNUP_RESUME_LINK_SUBJECT,
  SIGNUP_RESUME_PATH,
  signupResumeLinkContent,
  signupResumeLinkUrl,
} from '../communication/email/system-email/resolvers/signup-resume-link.template';

export interface SignupIntentResponse {
  id: string;
  email: string;
  full_name: string;
  choice: string;
  token: string;
  status: string;
  expires_at: string | null;
  created_at: string;
}

/**
 * Pre-tenant signup-intent flow. A signup_intent row is created when a visitor
 * starts onboarding; these endpoints let them resume it. There is NO tenant
 * here — this runs before a tenant exists. The intent (with its resume token)
 * is only retrievable by the token itself; email is never a lookup key for the
 * intent payload (sendResume emails the link to the address owner instead).
 * Public + throttled at the controller layer.
 */
@Injectable()
export class SignupIntentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
    private readonly email: EmailService,
    private readonly redirects: RedirectAllowlistService,
  ) {}

  async findByToken(token: string): Promise<SignupIntentResponse> {
    const now = new Date();
    const row = await this.prisma.signup_intents.findFirst({
      where: {
        token,
        status: 'pending',
        OR: [{ expires_at: null }, { expires_at: { gt: now } }],
      },
    });
    if (!this.isUsable(row, now)) {
      // An expired/consumed token must stop being a public PII credential.
      throw new NotFoundException('Signup intent not found');
    }
    return this.toResponse(row);
  }

  /**
   * Look up the caller's pending intent by email and re-send the resume link.
   * Quietly returns success even when no pending intent exists so the endpoint
   * cannot be used to enumerate which emails have started signup.
   */
  async sendResume(email: string): Promise<{ success: boolean }> {
    const frontendUrl = this.config.get<string>('FRONTEND_URL')?.trim();
    if (!frontendUrl)
      throw new ServiceUnavailableException({
        code: 'FRONTEND_NOT_CONFIGURED',
        message: 'FRONTEND_NOT_CONFIGURED',
      });
    const now = new Date();
    const row = await this.prisma.signup_intents.findFirst({
      where: {
        email: email.toLowerCase(),
        status: 'pending',
        OR: [{ expires_at: null }, { expires_at: { gt: now } }],
      },
      orderBy: { created_at: 'desc' },
    });
    // Anti-enumerate expired/consumed rows exactly like a missing email.
    if (!this.isUsable(row, now)) return { success: true };

    // ESE slice C: this explicit request is a new issuance generation. The
    // stamp is the generation source the SIGNUP_RESUME_LINK resolver reads
    // back, so it is written before the send and never reuses an earlier one;
    // a transport retry of THIS request finds the same stamp and replays it.
    const stamp = signupResumeResendStamp(row['updated_at'], now);
    const stamped = await this.prisma.signup_intents.updateMany({
      where: { id: row.id, status: 'pending' },
      data: { updated_at: stamp },
    });
    // The intent stopped being pending between the read and the write: send
    // nothing and answer exactly like a missing intent.
    if (stamped.count !== 1) return { success: true };

    // Feature 79 FR-008: the resume link is admitted by the exact allowlist.
    // A refusal sends nothing and answers like a missing row (anti-enumerate);
    // the payload-free `redirect.refused` signal is the operator evidence.
    let resumeBase: string;
    try {
      resumeBase = await admitPortalReturnTarget(
        this.redirects,
        frontendUrl,
        SIGNUP_RESUME_PATH,
        now,
      );
    } catch (error) {
      if (isRedirectRefusal(error)) return { success: true };
      throw error;
    }
    // INV-SEC-060: full_name is user-supplied; it reaches the email as text only.
    const resumeUrl = signupResumeLinkUrl(resumeBase, row.token, row.email);
    const content = signupResumeLinkContent(row.full_name, resumeUrl);

    // The link purpose is server-authorised: the resolver reloads this exact
    // intent row and rebuilds the same body, so the options below are only the
    // compatibility copy the boundary compares against its reserved envelope.
    await this.email.sendEmail(
      {
        to: row.email,
        subject: SIGNUP_RESUME_LINK_SUBJECT,
        html: content.html,
        text: content.text,
      },
      {
        kind: 'system',
        purpose: 'SIGNUP_RESUME_LINK',
        issuanceId: row.id,
      },
    );

    return { success: true };
  }

  private isUsable(
    row: Record<string, unknown> | null,
    now: Date,
  ): row is Record<string, unknown> {
    if (!row || row['status'] !== 'pending') return false;
    const expiry = row['expires_at'];
    const expiryMs =
      expiry instanceof Date
        ? expiry.getTime()
        : new Date(expiry as string).getTime();
    return expiry === null || expiry === undefined || expiryMs > now.getTime();
  }

  private toResponse(row: Record<string, unknown>): SignupIntentResponse {
    return {
      id: row['id'] as string,
      email: row['email'] as string,
      full_name: row['full_name'] as string,
      choice: row['choice'] as string,
      token: row['token'] as string,
      status: (row['status'] as string) ?? 'pending',
      expires_at:
        row['expires_at'] instanceof Date
          ? row['expires_at'].toISOString()
          : ((row['expires_at'] as string) ?? null),
      created_at:
        row['created_at'] instanceof Date
          ? row['created_at'].toISOString()
          : ((row['created_at'] as string) ?? new Date(0).toISOString()),
    };
  }
}
