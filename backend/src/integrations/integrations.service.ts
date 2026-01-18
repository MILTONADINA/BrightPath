import { Injectable, BadRequestException, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { ConfigService } from '@nestjs/config';
import { HttpService } from '@nestjs/axios';
import * as crypto from 'crypto';
import { firstValueFrom } from 'rxjs';

@Injectable()
export class IntegrationsService {
  private readonly logger = new Logger(IntegrationsService.name);
  private readonly encryptionKey: string;
  private readonly algorithm = 'aes-256-cbc';

  constructor(
    private prisma: PrismaService,
    private configService: ConfigService,
    private httpService: HttpService,
  ) {
    // Ensure key is 32 bytes.
    let key = this.configService.get<string>('ENCRYPTION_KEY');
    if (!key) {
      this.logger.warn(
        'ENCRYPTION_KEY not set. Using fallback (insecure). Set this env var in production.',
      );
      key = crypto
        .createHash('sha256')
        .update(
          this.configService.get<string>('JWT_SECRET') || 'fallback_secret',
        )
        .digest('hex')
        .substring(0, 32);
    }
    // Pad or truncate to 32 bytes if necessary (simple approach)
    this.encryptionKey =
      key.length === 32
        ? key
        : crypto
            .createHash('sha256')
            .update(key)
            .digest('hex')
            .substring(0, 32);
  }

  // Encryption methods
  private encrypt(text: string): string {
    const iv = crypto.randomBytes(16);
    const cipher = crypto.createCipheriv(
      this.algorithm,
      Buffer.from(this.encryptionKey),
      iv,
    );
    let encrypted = cipher.update(text);
    encrypted = Buffer.concat([encrypted, cipher.final()]);
    return iv.toString('hex') + ':' + encrypted.toString('hex');
  }

  private decrypt(text: string): string {
    const textParts = text.split(':');
    const ivHex = textParts.shift();
    if (!ivHex) throw new Error('Invalid encrypted text format');
    const iv = Buffer.from(ivHex, 'hex');
    const encryptedText = Buffer.from(textParts.join(':'), 'hex');
    const decipher = crypto.createDecipheriv(
      this.algorithm,
      Buffer.from(this.encryptionKey),
      iv,
    );
    let decrypted = decipher.update(encryptedText);
    decrypted = Buffer.concat([decrypted, decipher.final()]);
    return decrypted.toString();
  }

  async saveCredentials(
    tenantId: string,
    type: string,
    provider: string,
    credentials: Record<string, unknown>,
  ) {
    const encryptedConfig = this.encrypt(JSON.stringify(credentials));

    // Using integration_settings table
    return this.prisma.integration_settings.upsert({
      where: {
        tenant_id_integration_type_provider: {
          tenant_id: tenantId,
          integration_type: type,
          provider: provider,
        },
      },
      update: {
        config_encrypted: encryptedConfig,
        is_active: true,
        updated_at: new Date(),
      },
      create: {
        tenant_id: tenantId,
        integration_type: type,
        provider: provider,
        config_encrypted: encryptedConfig,
        is_active: true,
      },
    });
  }

  async getCredentials(tenantId: string, type: string, provider: string) {
    const settings = await this.prisma.integration_settings.findUnique({
      where: {
        tenant_id_integration_type_provider: {
          tenant_id: tenantId,
          integration_type: type,
          provider: provider,
        },
      },
    });

    if (!settings || !settings.config_encrypted) return null;

    try {
      const decrypted = this.decrypt(settings.config_encrypted);
      return JSON.parse(decrypted) as Record<string, unknown>;
    } catch (e) {
      this.logger.error('Decryption failed', e);
      return null;
    }
  }

  async testConnection(
    tenantId: string,
    type: string,
    provider: string,
    credentials?: Record<string, unknown>,
  ): Promise<{
    success: boolean;
    message?: string;
    error?: string;
    details?: Record<string, unknown>;
  }> {
    const creds: Record<string, unknown> | null =
      credentials || (await this.getCredentials(tenantId, type, provider));
    if (!creds)
      throw new BadRequestException('No credentials provided or found');

    if (type === 'mpesa') {
      return this.testMpesa(creds);
    } else if (type === 'sms') {
      return this.testSms(provider, creds);
    } else if (type === 'email') {
      return this.testEmail(creds);
    } else if (type === 'whatsapp') {
      return this.testWhatsapp(creds);
    } else if (type === 'stripe') {
      return this.testStripe(creds);
    }

    throw new BadRequestException(`Unknown integration type: ${type}`);
  }

  private async testMpesa(creds: Record<string, unknown>): Promise<{
    success: boolean;
    message?: string;
    error?: string;
    details?: Record<string, unknown>;
  }> {
    // Safaricom sandbox auth URL or Prod
    const { consumerKey, consumerSecret, isSandbox } = creds as {
      consumerKey: string;
      consumerSecret: string;
      isSandbox?: boolean;
    };

    const baseUrl = isSandbox
      ? 'https://sandbox.safaricom.co.ke'
      : 'https://api.safaricom.co.ke';

    const url = `${baseUrl}/oauth/v1/generate?grant_type=client_credentials`;

    try {
      const auth = Buffer.from(`${consumerKey}:${consumerSecret}`).toString(
        'base64',
      );
      const response = await firstValueFrom(
        this.httpService.get<{ access_token?: string }>(url, {
          headers: { Authorization: `Basic ${auth}` },
        }),
      );

      if (response.data?.access_token) {
        return {
          success: true,
          message: 'Connection successful',
          details: { access_token: '***' },
        };
      }
    } catch (err: unknown) {
      const e = err as {
        response?: { data?: { errorMessage?: string } };
        message?: string;
      };
      const errorMsg =
        e.response?.data?.errorMessage || e.message || 'Unknown error';
      this.logger.error(`MPesa connection check failed: ${errorMsg}`);
      return { success: false, error: `Connection failed: ${errorMsg}` };
    }
    return {
      success: false,
      error: 'Connection failed: No access token received',
    };
  }

  private async testStripe(creds: Record<string, unknown>): Promise<{
    success: boolean;
    message?: string;
    error?: string;
    details?: Record<string, unknown>;
  }> {
    const secret_key = creds.secret_key as string;
    if (!secret_key) return { success: false, error: 'Missing secret key' };

    try {
      // Test by retrieving balance
      const response = await firstValueFrom(
        this.httpService.get('https://api.stripe.com/v1/balance', {
          headers: {
            Authorization: `Bearer ${secret_key}`,
          },
        }),
      );

      if (response.data) {
        return {
          success: true,
          message: 'Stripe Connection Successful',
          details: { account_id: '***' },
        };
      }
    } catch (err: unknown) {
      const e = err as {
        response?: { data?: { error?: { message?: string } } };
        message?: string;
      };
      const errorMsg =
        e.response?.data?.error?.message || e.message || 'Unknown error';
      this.logger.error(`Stripe connection check failed: ${errorMsg}`);
      return { success: false, error: `Connection failed: ${errorMsg}` };
    }
    return { success: false, error: 'Connection failed' };
  }

  private testSms(provider: string, creds: Record<string, unknown>) {
    // Placeholder for SMS providers like Africa's Talking
    // TODO: Implement specific provider logic

    if (provider === 'africas_talking' || provider === 'africastalking') {
      // Basic check if apiKey and username exist (username wasn't in list but typically AT needs it)
      // creds might just have apiKey and senderId based on frontend form
      if (creds.apiKey) {
        return {
          success: true,
          message: 'SMS Credentials Validated (Format Check Only)',
        };
      }
      return { success: false, error: 'Missing apiKey' };
    }

    return {
      success: true,
      message: `SMS Connection Verified for ${provider} (Mock)`,
    };
  }

  private testEmail(creds: Record<string, unknown>) {
    // Mock for now, would typically use nodemailer.verify()
    if (creds.smtpHost && creds.smtpPort && creds.smtpUsername) {
      return { success: true, message: 'SMTP Connection Verified (Mock)' };
    }
    return { success: false, error: 'Invalid SMTP configuration' };
  }

  private testWhatsapp(creds: Record<string, unknown>) {
    // Mock for now
    if (creds.accessToken && creds.phoneNumberId) {
      return { success: true, message: 'WhatsApp Connection Verified (Mock)' };
    }
    return { success: false, error: 'Invalid WhatsApp configuration' };
  }
}
