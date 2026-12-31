// INV-VERIFY-024-CLASS: Enumerates all production sources to detect additional secret readers, quarantined writers, verifier imports and secret DTO fields beyond the closed classified sets.
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import type { ExecutionContext } from '@nestjs/common';
import { QUARANTINED_CREDENTIAL_COLUMNS } from './credential-material-inventory.helper';
import { LegacyCredentialWriteGuard } from './legacy-credential-write.guard';
import { Security2faController } from '../security/security-2fa.controller';
import { SecurityMfaController } from '../security/security-mfa.controller';
import { SecurityMfaBackupCodesController } from '../security/security-mfa-backup-codes.controller';
import { SecurityMfaMethodsController } from '../security/security-mfa-methods.controller';

/**
 * PREFLIGHT G3.2 (SECURITY_SPEC 1.6, FR-002 / FR-004 / FR-012): identity and
 * MFA are provider-owned; BrightPath may not become a second password, TOTP or
 * backup-secret authority. Closed-world censuses over the Prisma schema, the
 * operation catalogue, the DTOs and the production sources, so a new
 * secret-bearing column, field, writer, verifier library or unguarded legacy
 * factor route fails here until it is classified.
 */
const BACKEND = join(__dirname, '..', '..');
const SRC = join(BACKEND, 'src');

function productionSources(dir = SRC, out: string[] = []): string[] {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name !== 'testing') productionSources(full, out);
    } else if (
      entry.name.endsWith('.ts') &&
      !/\.(spec|spec-helper|spec-harness|fake|repo-contract\.test|d)\.ts$/.test(
        entry.name,
      ) &&
      !/fixtures?\.ts$/.test(entry.name)
    ) {
      out.push(full);
    }
  }
  return out;
}

const rel = (file: string) => relative(SRC, file).split(sep).join('/');
const SOURCES = productionSources().map((file) => ({
  file: rel(file),
  text: readFileSync(file, 'utf8'),
}));

// ── 1. Schema: every identity-secret-bearing column is classified ──────────

const SECRET_FIELD =
  /password|passwd|totp|otp_?secret|two_factor|2fa|backup_codes?|recovery_codes?|mfa_secret|passkey|credential/i;
const FACTOR_MODEL = /mfa|2fa|backup_code|totp|factor|webauthn|passkey/i;
const FACTOR_FIELD = /secret|seed|code|key|hash|counter/i;

type ColumnClass =
  | 'PROVIDER_OWNED'
  | 'QUARANTINED'
  | 'RETIRED_VERIFIER_PUBLIC_MATERIAL'
  | 'NOT_A_FACTOR_SECRET';

/** schema.model.field -> class. A discovered column absent here fails. */
const CLASSIFIED_COLUMNS: Record<string, ColumnClass> = {
  // Supabase Auth (GoTrue) owns the password hash; BrightPath never writes it.
  'auth.auth_users.encrypted_password': 'PROVIDER_OWNED',
  // FR-012 quarantine (migration *_05_credential_column_quarantine.sql).
  'public.user_2fa.secret': 'QUARANTINED',
  'public.user_2fa.backup_codes': 'QUARANTINED',
  'public.user_mfa.secret_encrypted': 'QUARANTINED',
  'public.user_mfa.backup_codes_encrypted': 'QUARANTINED',
  'public.backup_codes.code_hash': 'QUARANTINED',
  // O-05-1 DECIDED: passkeys never in release 1, BrightPath verifier retired
  // (bp-identity-passkey-001-fr-010.spec.ts). Public keys and ids, no secret.
  'public.webauthn_ceremonies.credential_name':
    'RETIRED_VERIFIER_PUBLIC_MATERIAL',
  'public.webauthn_ceremonies.credential_id':
    'RETIRED_VERIFIER_PUBLIC_MATERIAL',
  'public.webauthn_ceremonies.identifier_hash':
    'RETIRED_VERIFIER_PUBLIC_MATERIAL',
  'public.webauthn_ceremonies.network_hash': 'RETIRED_VERIFIER_PUBLIC_MATERIAL',
  'public.webauthn_credentials.credential_id':
    'RETIRED_VERIFIER_PUBLIC_MATERIAL',
  'public.webauthn_credentials.public_key': 'RETIRED_VERIFIER_PUBLIC_MATERIAL',
  'public.webauthn_credentials.public_key_format':
    'RETIRED_VERIFIER_PUBLIC_MATERIAL',
  // Names that match the patterns but hold no user authentication factor.
  'public.mpesa_settings.passkey': 'NOT_A_FACTOR_SECRET', // M-Pesa API passkey
  'public.bff_sessions.credential_envelope': 'NOT_A_FACTOR_SECRET', // ADR-005 session custody
  'public.user_security_preferences.two_factor_method': 'NOT_A_FACTOR_SECRET', // preference label
  'public.tertiary_equivalency_decisions.credential_hash':
    'NOT_A_FACTOR_SECRET', // academic credential
  'public.tertiary_equivalency_decisions.credential_state':
    'NOT_A_FACTOR_SECRET',
  // Replay receipt for a provider-verified code (90 s), not a verifier seed.
  'public.auth_mfa_code_receipts.key_id': 'NOT_A_FACTOR_SECRET',
};

function identitySecretColumns(schema: string): string[] {
  const found: string[] = [];
  for (const [, model, body] of schema.matchAll(
    /^model (\w+) \{\n([\s\S]*?)^\}/gm,
  )) {
    const db = /@@schema\("(\w+)"\)/.exec(body)?.[1] ?? 'public';
    for (const line of body.split('\n')) {
      const field = /^\s+(\w+)\s+(String|Bytes|Json)\b/.exec(line);
      if (!field) continue;
      const name = field[1];
      if (
        SECRET_FIELD.test(name) ||
        (FACTOR_MODEL.test(model) && FACTOR_FIELD.test(name))
      ) {
        found.push(`${db}.${model}.${name}`);
      }
    }
  }
  return found.sort();
}

function unclassified(schema: string): string[] {
  return identitySecretColumns(schema).filter(
    (key) => !(key in CLASSIFIED_COLUMNS),
  );
}

// ── 3. Writers of quarantined factor material (closed set) ─────────────────

const QUARANTINED_TABLES = [
  ...new Set(QUARANTINED_CREDENTIAL_COLUMNS.map((c) => c.table)),
].filter((t) => t !== 'users');
const WRITE = new RegExp(
  `\\.(?:${QUARANTINED_TABLES.join('|')})\\.(?:create|createMany|update|updateMany|upsert|delete|deleteMany)\\b|` +
    `(?:INSERT INTO|UPDATE|DELETE FROM)\\s+(?:public\\.)?"?(?:${QUARANTINED_TABLES.join('|')})\\b`,
);

/**
 * Every production module that writes quarantined material. All are the
 * legacy BrightPath MFA implementation behind the guarded /security/2fa and
 * /security/mfa routes, plus factor removal, which only ever drops material.
 */
const QUARANTINED_WRITERS = [
  'security/factor-removal-revocation.helper.ts',
  // Backup-code consumption, extracted from security-mfa-backup-codes.service.ts
  // (batch 58, god-file cap); imported only by that legacy service.
  'security/mfa-backup-code-consume.helper.ts',
  'security/mfa-backup-generation.helper.ts',
  'security/security-mfa-applied-schema-write.helper.ts',
  'security/security-mfa-factor-version.helper.ts',
  'security/security-mfa.service.ts',
];

/** Modules importing a password-hash or one-time-code library (legacy only). */
const FACTOR_LIBRARY_IMPORTERS = [
  'security/security-2fa.service.ts',
  'security/security-mfa-backup-codes.service.ts',
  'security/security-mfa-enroll.helper.ts',
];

// ── 4. DTO fields that carry a password or factor secret (closed set) ──────

type FieldClass =
  'PROVIDER_PASSTHROUGH' | 'LEGACY_DENIED_ROUTE' | 'NOT_IDENTITY';
const SECRET_DTO_FIELD =
  /^\s+(?:readonly )?((?:new_?|current_?)?[Pp]assword|new[A-Z]\w*Password|totp\w*|backup_?[Cc]odes?|recovery_?[Cc]odes?|secret|totp_?secret|mfa_?secret)[!?]?:/gm;
const CLASSIFIED_DTO_FIELDS: Record<string, FieldClass> = {
  // Forwarded to the identity provider and never persisted by BrightPath.
  'auth-ceremonies/dto/auth-ceremonies-recovery.dto.ts#new_password':
    'PROVIDER_PASSTHROUGH',
  'auth/dto/bff-web-session.dto.ts#password': 'PROVIDER_PASSTHROUGH',
  // Sign-up register and open-school: the password goes to the identity
  // provider. Registration keeps one keyed (HMAC) recovery fingerprint of
  // subject, email and password, `self_signup_registrations.creation_digest`;
  // it verifies no login.
  'signup-integration/signup-person-bff.dto.ts#password':
    'PROVIDER_PASSTHROUGH',
  'auth/web-ceremonies/dto/web-ceremony-link.dto.ts#new_password':
    'PROVIDER_PASSTHROUGH',
  'auth/web-ceremonies/dto/web-ceremony-mfa.dto.ts#password':
    'PROVIDER_PASSTHROUGH',
  'users/dto/mark-password-changed.dto.ts#newPassword': 'PROVIDER_PASSTHROUGH',
  // Response shapes of the LegacyCredentialWriteGuard-denied /security routes.
  'security/dto/security.dto.ts#secret': 'LEGACY_DENIED_ROUTE',
  'security/dto/security.dto.ts#backupCodes': 'LEGACY_DENIED_ROUTE',
  // Outbound webhook signing secret, not a user authentication factor.
  'integrations/dto/webhook-subscription.dto.ts#secret': 'NOT_IDENTITY',
};

// ── 2. Legacy BrightPath factor routes ─────────────────────────────────────

const LEGACY_FACTOR_PATH = /^\/api\/v1\/security\/(?:2fa|mfa)(?:\/|$)/;
const LEGACY_FACTOR_CONTROLLERS = [
  Security2faController,
  SecurityMfaController,
  SecurityMfaBackupCodesController,
  SecurityMfaMethodsController,
];

interface CatalogueOperation {
  id: string;
  surface: string;
  method: string;
  path: string;
  guards: string[];
  source: string;
}

function catalogue(): CatalogueOperation[] {
  const doc = JSON.parse(
    readFileSync(join(BACKEND, 'operation-catalogue.json'), 'utf8'),
  ) as { operations: CatalogueOperation[] };
  return doc.operations;
}

function guardContext(method: string): ExecutionContext {
  return {
    switchToHttp: () => ({ getRequest: () => ({ method }) }),
  } as ExecutionContext;
}

describe('G3.2 BrightPath holds no parallel password/TOTP/backup-secret authority', () => {
  const schema = readFileSync(join(BACKEND, 'prisma/schema.prisma'), 'utf8');

  it('classifies every identity-secret-bearing column in the schema (none unclassified)', () => {
    const found = identitySecretColumns(schema);
    expect(found.length).toBeGreaterThanOrEqual(15);
    expect(unclassified(schema)).toEqual([]);
    // No classification is stale: each one names a column that exists.
    expect(Object.keys(CLASSIFIED_COLUMNS).sort()).toEqual(found);
  });

  it('keeps provider-owned password material in the provider schema only', () => {
    const provider = Object.entries(CLASSIFIED_COLUMNS)
      .filter(([, cls]) => cls === 'PROVIDER_OWNED')
      .map(([key]) => key);
    expect(provider).toEqual(['auth.auth_users.encrypted_password']);
    for (const { file, text } of SOURCES) {
      expect(`${file}:${/encrypted_password/.test(text)}`).toBe(
        `${file}:false`,
      );
    }
  });

  it('classifies as QUARANTINED exactly the FR-012 quarantine list present in the schema', () => {
    const quarantined = Object.entries(CLASSIFIED_COLUMNS)
      .filter(([, cls]) => cls === 'QUARANTINED')
      .map(([key]) => key.slice('public.'.length))
      .sort();
    const listed = QUARANTINED_CREDENTIAL_COLUMNS.filter(
      (c) =>
        c.table !== 'users' &&
        new RegExp(`^model ${c.table} \\{`, 'm').test(schema),
    )
      .map((c) => `${c.table}.${c.column}`)
      .sort();
    expect(quarantined).toEqual(listed);
  });

  it('fails a schema that adds an unclassified factor secret (self-test)', () => {
    const hostile = schema.replace(
      /^model user_security_preferences \{\n/m,
      (m) => `${m}  totp_seed String?\n`,
    );
    expect(unclassified(hostile)).toEqual([
      'public.user_security_preferences.totp_seed',
    ]);
    const hostileModel = `${schema}\nmodel recovery_factor {\n  id String @id\n  seed String\n  @@schema("public")\n}\n`;
    expect(unclassified(hostileModel)).toEqual(['public.recovery_factor.seed']);
  });

  it('guards every catalogued legacy factor route with LegacyCredentialWriteGuard', () => {
    const legacy = catalogue().filter(
      (op) => op.surface === 'backend-http' && LEGACY_FACTOR_PATH.test(op.path),
    );
    expect(legacy).toHaveLength(14);
    expect(
      legacy
        .filter((op) => !op.guards.includes('LegacyCredentialWriteGuard'))
        .map((op) => op.id),
    ).toEqual([]);
    expect([...new Set(legacy.map((op) => op.source))].sort()).toEqual(
      [
        'backend/src/security/security-2fa.controller.ts',
        'backend/src/security/security-mfa-backup-codes.controller.ts',
        'backend/src/security/security-mfa-methods.controller.ts',
        'backend/src/security/security-mfa.controller.ts',
      ].sort(),
    );
  });

  it('runs LegacyCredentialWriteGuard first on every legacy factor controller', () => {
    for (const controller of LEGACY_FACTOR_CONTROLLERS) {
      const guards = Reflect.getMetadata(GUARDS_METADATA, controller) as
        unknown[] | undefined;
      expect(
        `${controller.name}:${guards?.[0] === LegacyCredentialWriteGuard}`,
      ).toBe(`${controller.name}:true`);
    }
  });

  it('denies every unsafe request to a legacy factor route and passes safe reads', () => {
    const guard = new LegacyCredentialWriteGuard();
    for (const method of ['POST', 'PUT', 'PATCH', 'DELETE']) {
      expect(() => guard.canActivate(guardContext(method))).toThrow();
    }
    for (const method of ['GET', 'HEAD', 'OPTIONS']) {
      expect(guard.canActivate(guardContext(method))).toBe(true);
    }
  });

  it('confines writes of quarantined factor material to the closed legacy writer set', () => {
    const writers = SOURCES.filter(({ text }) => WRITE.test(text))
      .map(({ file }) => file)
      .sort();
    expect(writers).toEqual(QUARANTINED_WRITERS);
  });

  it('confines password-hash and one-time-code libraries to the legacy security modules', () => {
    const importers = SOURCES.filter(({ text }) =>
      /['"](?:otplib|speakeasy|bcrypt|bcryptjs|argon2)['"]/.test(text),
    )
      .map(({ file }) => file)
      .sort();
    expect(importers).toEqual(FACTOR_LIBRARY_IMPORTERS);
  });

  it('classifies every DTO field that carries a password or factor secret', () => {
    const fields = new Set<string>();
    for (const { file, text } of SOURCES) {
      if (!file.endsWith('.dto.ts')) continue;
      for (const match of text.matchAll(SECRET_DTO_FIELD)) {
        fields.add(`${file}#${match[1]}`);
      }
    }
    expect([...fields].sort()).toEqual(
      Object.keys(CLASSIFIED_DTO_FIELDS).sort(),
    );
  });
});
