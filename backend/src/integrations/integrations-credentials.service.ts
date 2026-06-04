import {
  Injectable,
  BadRequestException,
  InternalServerErrorException,
  Logger,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { ConfigService } from '@nestjs/config';
import * as crypto from 'crypto';

@Injectable()
export class IntegrationsCredentialsService {
  private readonly logger = new Logger(IntegrationsCredentialsService.name);
  readonly encryptionKey: string;
  // Authenticated encryption for new credentials (integrity + confidentiality).
  private readonly algorithm = 'aes-256-gcm';
  // Legacy unauthenticated algorithm — kept only to decrypt rows written
  // before the GCM upgrade so existing config_encrypted still reads.
  private readonly legacyAlgorithm = 'aes-256-cbc';

  constructor(
    private prisma: PrismaService,
    private configService: ConfigService,
  ) {
    const key = this.configService.get<string>('ENCRYPTION_KEY');
    if (!key) {
      throw new InternalServerErrorException(
        'ENCRYPTION_KEY environment variable is required for integration credential encryption.',
      );
    }
    this.encryptionKey =
      key.length === 32
        ? key
        : crypto
            .createHash('sha256')
            .update(key)
            .digest('hex')
            .substring(0, 32);
  }

  /**
   * Encrypt with AES-256-GCM. Output format: iv:authTag:ciphertext (all hex).
   * The auth tag provides integrity/tamper detection that the legacy
   * AES-256-CBC scheme lacked.
   */
  encrypt(text: string): string {
    const iv = crypto.randomBytes(16);
    const cipher = crypto.createCipheriv(
      this.algorithm,
      Buffer.from(this.encryptionKey),
      iv,
    );
    let encrypted = cipher.update(text);
    encrypted = Buffer.concat([encrypted, cipher.final()]);
    const authTag = cipher.getAuthTag();
    return [
      iv.toString('hex'),
      authTag.toString('hex'),
      encrypted.toString('hex'),
    ].join(':');
  }

  /**
   * Decrypt a stored value. New rows are iv:authTag:ciphertext (GCM, verified
   * via the auth tag); legacy rows are iv:ciphertext (CBC) and fall through to
   * the unauthenticated path so pre-upgrade credentials still read.
   */
  decrypt(text: string): string {
    const textParts = text.split(':');
    const ivHex = textParts.shift();
    if (!ivHex) throw new BadRequestException('Invalid encrypted text format');
    const iv = Buffer.from(ivHex, 'hex');

    // Three segments → authenticated GCM (iv:authTag:ciphertext).
    if (textParts.length === 2) {
      const authTag = Buffer.from(textParts[0], 'hex');
      const encryptedText = Buffer.from(textParts[1], 'hex');
      const decipher = crypto.createDecipheriv(
        this.algorithm,
        Buffer.from(this.encryptionKey),
        iv,
      );
      decipher.setAuthTag(authTag);
      let decrypted = decipher.update(encryptedText);
      decrypted = Buffer.concat([decrypted, decipher.final()]);
      return decrypted.toString();
    }

    // Legacy two-segment format → unauthenticated CBC fallback.
    const encryptedText = Buffer.from(textParts.join(':'), 'hex');
    const decipher = crypto.createDecipheriv(
      this.legacyAlgorithm,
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
}
