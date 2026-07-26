import {
  Injectable,
  BadRequestException,
  InternalServerErrorException,
  Logger,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { ConfigService } from '@nestjs/config';
import * as crypto from 'crypto';

/** Full-length GCM authentication tag, in bytes. Truncated tags are refused. */
const AUTH_TAG_BYTES = 16;

@Injectable()
export class IntegrationsCredentialsService {
  private readonly logger = new Logger(IntegrationsCredentialsService.name);
  // 32-byte (256-bit) AES key derived with PBKDF2 — full 256-bit entropy.
  // Was previously an ASCII-hex SUBSTRING of a SHA-256 digest, which only gave
  // ~128 bits of effective entropy (hex chars span 4 bits each, 32 chars = 128
  // bits). Mirrors common/encryption.service.ts (OWASP A02).
  readonly encryptionKey: Buffer;
  // Authenticated encryption for new credentials (integrity + confidentiality).
  private readonly algorithm = 'aes-256-gcm';
  // Legacy unauthenticated algorithm — kept only to decrypt rows written
  // before the GCM upgrade so existing config_encrypted still reads.
  private readonly legacyAlgorithm = 'aes-256-cbc';
  // Legacy KEY: pre-upgrade rows were encrypted under the weak SHA-256-hex
  // substring key, NOT the PBKDF2 key — so the CBC fallback must use this old
  // derivation to read them (one-way key rotation; they re-encrypt under the
  // strong GCM key on the next saveCredentials).
  private readonly legacyKey: Buffer;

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
    this.encryptionKey = crypto.pbkdf2Sync(
      key,
      'brightpath-aes256-salt',
      100000,
      32,
      'sha256',
    );
    this.legacyKey = Buffer.from(
      crypto.createHash('sha256').update(key).digest('hex').substring(0, 32),
    );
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
      this.encryptionKey,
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
      // Defence in depth, NOT a vulnerability fix — measured, not assumed.
      // The GCM spec permits truncated authentication tags (4/8/12–16 bytes),
      // and a 32-bit tag is brute-forceable, so a scanner flags a
      // createDecipheriv with no authTagLength. On this runtime that concern
      // does not apply: Node 24 defaults GCM to a 16-byte tag and setAuthTag
      // rejects 4, 8, 12, 13, 14 and 15-byte tags outright (verified
      // empirically). The pin and the explicit length check therefore change
      // no behaviour today — they state the invariant in the code rather than
      // relying on a runtime default, and keep the scanner's finding at zero
      // instead of parked in a baseline where a real one could hide behind it.
      if (authTag.length !== AUTH_TAG_BYTES) {
        throw new BadRequestException('Invalid encrypted text format');
      }
      const decipher = crypto.createDecipheriv(
        this.algorithm,
        this.encryptionKey,
        iv,
        { authTagLength: AUTH_TAG_BYTES },
      );
      decipher.setAuthTag(authTag);
      let decrypted = decipher.update(encryptedText);
      decrypted = Buffer.concat([decrypted, decipher.final()]);
      return decrypted.toString();
    }

    // Legacy two-segment format → unauthenticated CBC fallback.
    // Pre-GCM rows were encrypted under the old SHA-256-hex-substring key,
    // NOT the PBKDF2 key, so the CBC path must decrypt with this.legacyKey.
    const encryptedText = Buffer.from(textParts.join(':'), 'hex');
    const decipher = crypto.createDecipheriv(
      this.legacyAlgorithm,
      this.legacyKey,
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
