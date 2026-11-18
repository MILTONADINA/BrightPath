/**
 * Feature 42 FR-005 (BP-BLUEPRINT-0127-001): current-state inventory of the
 * ADR-005 web session boundary.
 *
 * The report keeps three things apart so nobody can claim the BFF is either
 * absent or finished:
 *   1. ADDITIVE_BFF  - backend store, crypto, provider-exchange and intake files
 *                      that exist today (additive, behind BFF_WEB_SESSION_ENABLED);
 *   2. JOINED_MIGRATION - portal routing and end-to-end ceremony steps that are
 *                      not delivered; absence of joined proof blocks activation;
 *   3. NON_CONFORMANCE - browser and native credential non-conformances that
 *                      stay explicit until removed.
 *
 * Paths are repository-relative. Presence is evaluated by the caller through an
 * injected `exists` probe so the report is deterministic and testable.
 */

export type WebCredentialsInventoryKind =
  'ADDITIVE_BFF' | 'JOINED_MIGRATION' | 'NON_CONFORMANCE';

export interface WebCredentialsInventoryItem {
  readonly id: string;
  readonly kind: WebCredentialsInventoryKind;
  readonly description: string;
  /** Repository-relative evidence path, when the item is a file. */
  readonly path?: string;
}

export type WebCredentialsItemStatus =
  'PRESENT' | 'MISSING' | 'NOT_DELIVERED' | 'OPEN_BLOCKER';

export interface WebCredentialsInventoryRow extends WebCredentialsInventoryItem {
  readonly status: WebCredentialsItemStatus;
}

export interface WebCredentialsInventoryReport {
  readonly additiveBff: readonly WebCredentialsInventoryRow[];
  readonly joinedMigration: readonly WebCredentialsInventoryRow[];
  readonly nonConformances: readonly WebCredentialsInventoryRow[];
  /** True only when every additive file is present AND nothing is missing. */
  readonly activationAllowed: boolean;
  /** True when at least one additive BFF file exists (never report "absent"). */
  readonly additiveBffPresent: boolean;
}

const BFF = (id: string, path: string, description: string) =>
  ({ id, kind: 'ADDITIVE_BFF', path, description }) as const;

export const WEB_CREDENTIALS_INVENTORY: readonly WebCredentialsInventoryItem[] =
  Object.freeze([
    BFF(
      'bff.store',
      'backend/src/auth/bff-session.store.ts',
      'Durable BFF session store (custody adapter)',
    ),
    BFF(
      'bff.crypto',
      'backend/src/auth/bff-session-crypto.helper.ts',
      'Handle HMAC digest and AES-256-GCM envelope',
    ),
    BFF(
      'bff.provider-exchange',
      'backend/src/auth/bff-provider-exchange.helper.ts',
      'Server-side provider token exchange',
    ),
    BFF(
      'bff.intake-guard',
      'backend/src/auth/bff-request-intake.guard.ts',
      'Cookie principal intake',
    ),
    BFF(
      'bff.intake-gate',
      'backend/src/auth/bff-intake.gate.ts',
      'Global BFF intake gate',
    ),
    BFF(
      'bff.http-policy',
      'backend/src/auth/bff-http-policy.helper.ts',
      'Origin, Fetch Metadata and CSRF policy',
    ),
    BFF(
      'bff.lifecycle',
      'backend/src/auth/bff-session-lifecycle.helper.ts',
      'Login, refresh and logout orchestration',
    ),
    BFF(
      'bff.authenticator',
      'backend/src/auth/bff-session-authenticator.ts',
      'Live principal revalidation',
    ),
    BFF(
      'bff.config',
      'backend/src/auth/bff-config.helper.ts',
      'Activation switch and key references',
    ),
    BFF(
      'bff.controller',
      'backend/src/auth/bff-web-session.controller.ts',
      'Password login, status, refresh and logout routes',
    ),
    BFF(
      'bff.migration',
      'supabase/migrations/20260906020000_durable_bff_sessions.sql',
      'Durable BFF session schema',
    ),
    {
      id: 'portal.api-rewrite',
      kind: 'JOINED_MIGRATION',
      description:
        'Same-origin /api rewrite ahead of the SPA fallback (D3-SESSION-FORWARDING)',
    },
    {
      id: 'portal.bff-client',
      kind: 'JOINED_MIGRATION',
      description:
        'Portal login, refresh, logout and business traffic through /auth/web-session with x-bp-csrf',
    },
    {
      id: 'ceremony.recovery-mfa-oauth',
      kind: 'JOINED_MIGRATION',
      description:
        'Start, callback, recovery and MFA ceremonies mediated by NestJS',
    },
    {
      id: 'ceremony.end-to-end-proof',
      kind: 'JOINED_MIGRATION',
      description: 'Joined end-to-end proof of portal BFF sessions on staging',
    },
    {
      id: 'browser.persisted-supabase-session',
      kind: 'NON_CONFORMANCE',
      path: 'apps/portal/src/integrations/supabase/client.ts',
      description:
        'Portal Supabase client persists a provider session in browser storage (release blocker)',
    },
    {
      id: 'browser.direct-provider-auth',
      kind: 'NON_CONFORMANCE',
      description:
        'Portal calls provider Auth (sign-in, OAuth, refresh) directly (release blocker)',
    },
    {
      id: 'native.custody-representation',
      kind: 'NON_CONFORMANCE',
      description:
        'Native at-rest provider-session representation pending OWNER-NATIVE-SECURITY-001 ADR; native profile disabled',
    },
  ]);

/**
 * Build the report. `exists` answers whether a repository-relative path is
 * present. Joined-migration items are NOT_DELIVERED unless `delivered` names
 * them with evidence; non-conformances stay OPEN_BLOCKER unless `resolved`
 * names them. Defaults are fail-closed.
 */
export function buildWebCredentialsInventory(
  exists: (path: string) => boolean,
  evidence: {
    delivered?: ReadonlySet<string>;
    resolved?: ReadonlySet<string>;
  } = {},
): WebCredentialsInventoryReport {
  const rows = WEB_CREDENTIALS_INVENTORY.map(
    (item): WebCredentialsInventoryRow => {
      if (item.kind === 'ADDITIVE_BFF') {
        return {
          ...item,
          status: item.path && exists(item.path) ? 'PRESENT' : 'MISSING',
        };
      }
      if (item.kind === 'JOINED_MIGRATION') {
        return {
          ...item,
          status: evidence.delivered?.has(item.id)
            ? 'PRESENT'
            : 'NOT_DELIVERED',
        };
      }
      return {
        ...item,
        status: evidence.resolved?.has(item.id) ? 'PRESENT' : 'OPEN_BLOCKER',
      };
    },
  );
  const additiveBff = rows.filter((row) => row.kind === 'ADDITIVE_BFF');
  const joinedMigration = rows.filter((row) => row.kind === 'JOINED_MIGRATION');
  const nonConformances = rows.filter((row) => row.kind === 'NON_CONFORMANCE');
  return {
    additiveBff,
    joinedMigration,
    nonConformances,
    additiveBffPresent: additiveBff.some((row) => row.status === 'PRESENT'),
    activationAllowed: rows.every((row) => row.status === 'PRESENT'),
  };
}
