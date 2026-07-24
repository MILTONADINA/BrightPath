import { ServiceUnavailableException } from '@nestjs/common';
import {
  UpsertEmailSettingsDto,
  TestEmailConnectionDto,
} from './dto/email-settings.dto';
import { UpsertSsoSettingsDto } from './dto/sso-settings.dto';

/**
 * Pure helpers for the Email/SSO integration surfaces, kept out of the service
 * so it stays under the god-file limit and the config/redaction logic is
 * unit-testable in isolation.
 */
export type Config = Record<string, unknown>;

/**
 * Decrypt + parse a config blob. A genuinely unset blob is `{}`, but an
 * undecryptable/garbage value must FAIL LOUDLY: silently returning `{}` makes a
 * live SMTP password / SSO client secret look "not configured", and the very
 * next save then merges over an empty base and destroys the stored secret.
 */
export function decodeConfig(
  decrypt: (s: string) => string,
  encrypted: string | null,
): Config {
  if (!encrypted) return {};
  try {
    return JSON.parse(decrypt(encrypted)) as Config;
  } catch {
    throw new ServiceUnavailableException(
      'Stored integration credentials could not be decrypted. Check ENCRYPTION_KEY before re-saving — saving now would overwrite the stored secrets.',
    );
  }
}

/** Merge only the defined keys of `patch` over `base` (preserve-on-undefined). */
export function mergeDefined(base: Config, patch: Config): Config {
  const out: Config = { ...base };
  for (const [k, v] of Object.entries(patch)) {
    if (v !== undefined) out[k] = v;
  }
  return out;
}

/** The persisted (encrypted) config fields for an email/SMTP integration. */
export function emailPatch(dto: UpsertEmailSettingsDto): Config {
  return {
    smtp_host: dto.smtp_host,
    smtp_port: dto.smtp_port,
    smtp_username: dto.smtp_username,
    smtp_password: dto.smtp_password,
    from_email: dto.from_email,
    from_name: dto.from_name,
    use_tls: dto.use_tls,
    use_ssl: dto.use_ssl,
  };
}

/** The persisted (encrypted) config fields for an SSO integration. */
export function ssoPatch(dto: UpsertSsoSettingsDto): Config {
  return {
    provider: dto.provider,
    client_id: dto.client_id,
    client_secret: dto.client_secret,
    redirect_uri: dto.redirect_uri,
    entity_id: dto.entity_id,
    sso_url: dto.sso_url,
    certificate: dto.certificate,
    attribute_mapping: dto.attribute_mapping,
  };
}

/**
 * Validate an SMTP configuration shape. Checks the settings are complete and
 * well-formed — it does NOT open a live SMTP session (no mail is sent).
 */
export function validateSmtpConfig(dto: TestEmailConnectionDto): {
  success: boolean;
  message: string;
} {
  if (!dto.smtp_host)
    return { success: false, message: 'SMTP host is required.' };
  if (!dto.smtp_port)
    return { success: false, message: 'SMTP port is required.' };
  if (!dto.smtp_username)
    return { success: false, message: 'SMTP username is required.' };
  if (!dto.smtp_password)
    return { success: false, message: 'SMTP password is required.' };
  if (!dto.from_email)
    return {
      success: false,
      message: 'A valid from-email address is required.',
    };
  return {
    success: true,
    message:
      'SMTP configuration is valid. Save it to start sending email; delivery is confirmed on the first send.',
  };
}
