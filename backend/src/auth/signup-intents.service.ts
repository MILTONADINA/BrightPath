import { Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service';
import { EmailService } from '../communication/email/email.service';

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
 * here — this runs before a tenant exists — so lookups key off the unique email
 * / token only. Public + throttled at the controller layer.
 */
@Injectable()
export class SignupIntentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
    private readonly email: EmailService,
  ) {}

  async findByToken(token: string): Promise<SignupIntentResponse> {
    const row = await this.prisma.signup_intents.findUnique({
      where: { token },
    });
    if (!row) throw new NotFoundException('Signup intent not found');
    return this.toResponse(row);
  }

  async findByEmail(
    email: string,
    status?: string,
  ): Promise<SignupIntentResponse> {
    const row = await this.prisma.signup_intents.findFirst({
      where: {
        email: email.toLowerCase(),
        ...(status ? { status } : {}),
      },
      orderBy: { created_at: 'desc' },
    });
    if (!row) throw new NotFoundException('Signup intent not found');
    return this.toResponse(row);
  }

  /**
   * Look up the caller's pending intent by email and re-send the resume link.
   * Quietly returns success even when no pending intent exists so the endpoint
   * cannot be used to enumerate which emails have started signup.
   */
  async sendResume(email: string): Promise<{ success: boolean }> {
    const row = await this.prisma.signup_intents.findFirst({
      where: { email: email.toLowerCase(), status: 'pending' },
      orderBy: { created_at: 'desc' },
    });
    if (!row) return { success: true };

    const frontendUrl =
      this.config.get<string>('FRONTEND_URL') ||
      'https://bright-path-ten.vercel.app';
    const resumeUrl = `${frontendUrl}/signup/resume?token=${row.token}`;
    const html = `
      <p>Hello ${row.full_name},</p>
      <p>You started creating your BrightPath account but didn't finish.</p>
      <p><a href="${resumeUrl}">Resume your signup</a></p>
      <p>If you didn't request this, you can safely ignore this email.</p>
    `;

    await this.email.sendEmail({
      to: row.email,
      subject: 'Resume your BrightPath signup',
      html,
    });

    return { success: true };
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
