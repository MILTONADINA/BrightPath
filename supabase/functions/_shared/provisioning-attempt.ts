import {
  AccountSetupDeliveryError,
  type AccountSetupDeliveryParams,
  deliverAccountSetupOrRollback,
} from "./account-setup-delivery.ts";

// security_audit_events is part of the baseline/applied DDL. Keeping the saga
// there avoids making a shipped Edge function depend on a pending migration.
const ATTEMPT_EVENT = "account_provisioning_attempt";

// deno-lint-ignore no-explicit-any
type AttemptDb = { from(table: string): any };

export type ProvisioningAttemptStage =
  | "reserved"
  | "auth_dispatching"
  | "auth_created"
  | "setup_pending"
  | "setup_in_doubt"
  | "cleanup_pending"
  | "completed"
  | "failed";

export interface ProvisioningAttemptPlan {
  tenantId: string;
  operationId: string;
  rowKey: string;
  email: string;
  role: string;
  organizationId: string | null;
  source: "bulk-create-users" | "bulk-import-execute";
  frontendUrl: string;
  expectedResources: string[];
  effect: unknown;
}

export interface ProvisioningAttemptMetadata {
  schema_version: 1;
  normalized_email: string;
  role: string;
  organization_id: string | null;
  source: ProvisioningAttemptPlan["source"];
  frontend_url: string;
  expected_resources: string[];
  effect_fingerprint: string;
  owner_token: string;
  stage: ProvisioningAttemptStage;
  auth_user_id: string | null;
  updated_at: string;
}

export interface ProvisioningAttempt {
  id: string;
  tenantId: string;
  metadata: ProvisioningAttemptMetadata;
}

export type BeginProvisioningAttemptResult =
  | { status: "owned"; attempt: ProvisioningAttempt }
  | { status: "completed"; attemptId: string; accountId: string };

export class ProvisioningReconciliationRequired extends Error {
  constructor(
    readonly reconciliationId: string,
    readonly stage: ProvisioningAttemptStage,
  ) {
    super("Account provisioning requires reconciliation");
    this.name = "ProvisioningReconciliationRequired";
  }
}

export class ProvisioningAttemptConflict extends Error {
  constructor(message = "Provisioning operation conflicts with prior intent") {
    super(message);
    this.name = "ProvisioningAttemptConflict";
  }
}

function canonicalJson(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(canonicalJson);
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>)
        .sort(([left], [right]) => left.localeCompare(right))
        .map(([key, item]) => [key, canonicalJson(item)]),
    );
  }
  return value === undefined ? null : value;
}

async function sha256(value: unknown): Promise<Uint8Array> {
  return new Uint8Array(
    await crypto.subtle.digest(
      "SHA-256",
      new TextEncoder().encode(JSON.stringify(canonicalJson(value))),
    ),
  );
}

function hex(bytes: Uint8Array): string {
  return [...bytes]
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

export async function provisioningAttemptId(
  tenantId: string,
  operationId: string,
  rowKey: string,
): Promise<string> {
  const bytes = (await sha256({
    namespace: "account-provisioning",
    tenantId,
    operationId,
    rowKey,
  })).slice(0, 16);
  bytes[6] = (bytes[6] & 0x0f) | 0x50;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const value = hex(bytes);
  return `${value.slice(0, 8)}-${value.slice(8, 12)}-${value.slice(12, 16)}-${
    value.slice(16, 20)
  }-${value.slice(20)}`;
}

async function effectFingerprint(
  plan: ProvisioningAttemptPlan,
): Promise<string> {
  return hex(
    await sha256({
      email: plan.email.trim().toLowerCase(),
      role: plan.role,
      organizationId: plan.organizationId,
      source: plan.source,
      expectedResources: [...plan.expectedResources].sort(),
      effect: plan.effect,
    }),
  );
}

function parseMetadata(value: unknown): ProvisioningAttemptMetadata | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const item = value as Record<string, unknown>;
  if (
    item.schema_version !== 1 ||
    typeof item.normalized_email !== "string" ||
    typeof item.role !== "string" ||
    typeof item.source !== "string" ||
    typeof item.frontend_url !== "string" ||
    !Array.isArray(item.expected_resources) ||
    typeof item.effect_fingerprint !== "string" ||
    typeof item.owner_token !== "string" ||
    typeof item.stage !== "string" ||
    typeof item.updated_at !== "string"
  ) return null;
  return item as unknown as ProvisioningAttemptMetadata;
}

/** Reserve a durable, payload-bound account saga before the Auth request. */
export async function beginProvisioningAttempt(
  db: AttemptDb,
  plan: ProvisioningAttemptPlan,
  now = new Date(),
  ownerToken = crypto.randomUUID(),
): Promise<BeginProvisioningAttemptResult> {
  const id = await provisioningAttemptId(
    plan.tenantId,
    plan.operationId,
    plan.rowKey,
  );
  const fingerprint = await effectFingerprint(plan);
  const metadata: ProvisioningAttemptMetadata = {
    schema_version: 1,
    normalized_email: plan.email.trim().toLowerCase(),
    role: plan.role,
    organization_id: plan.organizationId,
    source: plan.source,
    frontend_url: plan.frontendUrl,
    expected_resources: [...plan.expectedResources].sort(),
    effect_fingerprint: fingerprint,
    owner_token: ownerToken,
    stage: "reserved",
    auth_user_id: null,
    updated_at: now.toISOString(),
  };
  let inserted = null;
  try {
    inserted = await db.from("security_audit_events").insert({
      id,
      tenant_id: plan.tenantId,
      event_type: ATTEMPT_EVENT,
      severity: "medium",
      description: "Account provisioning requires completion or reconciliation",
      metadata,
      resolved: false,
      created_at: now.toISOString(),
      updated_at: now.toISOString(),
    }).select("id").single();
  } catch {
    // A lost INSERT response is recovered by the deterministic primary key.
  }
  if (!inserted?.error && inserted?.data?.id === id) {
    return {
      status: "owned",
      attempt: { id, tenantId: plan.tenantId, metadata },
    };
  }

  let recoveredRow: { data: unknown; error: unknown };
  try {
    recoveredRow = await db.from("security_audit_events")
      .select("id, metadata, resolved")
      .eq("id", id)
      .eq("tenant_id", plan.tenantId)
      .maybeSingle();
  } catch {
    throw new ProvisioningReconciliationRequired(id, "reserved");
  }
  const { data: existing, error } = recoveredRow as {
    data: { id?: string; metadata?: unknown; resolved?: boolean } | null;
    error: unknown;
  };
  const recovered = parseMetadata(existing?.metadata);
  if (error || !existing || !recovered) {
    throw new ProvisioningReconciliationRequired(id, "reserved");
  }
  if (
    recovered.effect_fingerprint !== fingerprint ||
    recovered.normalized_email !== metadata.normalized_email
  ) {
    throw new ProvisioningAttemptConflict();
  }
  if (existing.resolved === true) {
    if (recovered.stage === "completed" && recovered.auth_user_id) {
      return {
        status: "completed",
        attemptId: id,
        accountId: recovered.auth_user_id,
      };
    }
    throw new ProvisioningAttemptConflict(
      "Provisioning operation already failed",
    );
  }

  // `reserved` proves Auth was never dispatched. It is the only stage another
  // invocation may safely claim. The compare-and-set keeps one owner.
  if (recovered.stage === "reserved") {
    const claimedMetadata = {
      ...recovered,
      owner_token: ownerToken,
      updated_at: now.toISOString(),
    };
    const { data: claimed, error: claimError } = await db
      .from("security_audit_events")
      .update({ metadata: claimedMetadata, updated_at: now.toISOString() })
      .eq("id", id)
      .eq("tenant_id", plan.tenantId)
      .eq("event_type", ATTEMPT_EVENT)
      .eq("resolved", false)
      .contains("metadata", {
        owner_token: recovered.owner_token,
        stage: "reserved",
      })
      .select("id")
      .maybeSingle();
    if (!claimError && claimed?.id === id) {
      return {
        status: "owned",
        attempt: { id, tenantId: plan.tenantId, metadata: claimedMetadata },
      };
    }
  }
  throw new ProvisioningReconciliationRequired(id, recovered.stage);
}

async function transitionAttempt(
  db: AttemptDb,
  attempt: ProvisioningAttempt,
  stage: ProvisioningAttemptStage,
  patch: Partial<ProvisioningAttemptMetadata> = {},
  resolved = false,
): Promise<void> {
  const previous = attempt.metadata;
  const next = {
    ...previous,
    ...patch,
    stage,
    updated_at: new Date().toISOString(),
  };
  const { data, error } = await db.from("security_audit_events")
    .update({
      metadata: next,
      resolved,
      resolved_at: resolved ? new Date().toISOString() : null,
      updated_at: next.updated_at,
    })
    .eq("id", attempt.id)
    .eq("tenant_id", attempt.tenantId)
    .eq("event_type", ATTEMPT_EVENT)
    .eq("resolved", false)
    .contains("metadata", {
      owner_token: previous.owner_token,
      stage: previous.stage,
    })
    .select("id")
    .maybeSingle();
  if (error || data?.id !== attempt.id) {
    throw new ProvisioningReconciliationRequired(attempt.id, previous.stage);
  }
  attempt.metadata = next;
}

interface AuthUser {
  id: string;
  email?: string | null;
  user_metadata?: Record<string, unknown> | null;
}

interface AuthCreateResult {
  data: { user: AuthUser | null } | null;
  error: unknown;
}

async function findAttemptAuthUser(
  listUsers: (params: { page: number; perPage: number }) => Promise<{
    data: { users: AuthUser[]; nextPage?: number | null } | null;
    error: unknown;
  }>,
  attempt: ProvisioningAttempt,
): Promise<{ own: AuthUser | null; conflicting: boolean; complete: boolean }> {
  const perPage = 200;
  for (let page = 1; page <= 100; page++) {
    const { data, error } = await listUsers({ page, perPage });
    if (error) return { own: null, conflicting: false, complete: false };
    const users = data?.users ?? [];
    const match = users.find((user) =>
      (user.email ?? "").trim().toLowerCase() ===
        attempt.metadata.normalized_email
    );
    if (match) {
      return {
        own: match.user_metadata?.provisioning_attempt_id === attempt.id
          ? match
          : null,
        conflicting:
          match.user_metadata?.provisioning_attempt_id !== attempt.id,
        complete: true,
      };
    }
    const nextPage = data?.nextPage;
    if (nextPage === null || users.length < perPage) {
      return { own: null, conflicting: false, complete: true };
    }
  }
  return { own: null, conflicting: false, complete: false };
}

/** Dispatch Auth only after the durable marker, then reconcile by email+marker. */
export async function provisionAuthIdentity(
  db: AttemptDb,
  client: {
    auth: {
      admin: {
        listUsers: Parameters<typeof findAttemptAuthUser>[0];
      };
    };
  },
  attempt: ProvisioningAttempt,
  createUser: () => PromiseLike<AuthCreateResult>,
): Promise<AuthUser> {
  await transitionAttempt(db, attempt, "auth_dispatching");
  let result: AuthCreateResult | null = null;
  let threw = false;
  try {
    result = await createUser();
  } catch {
    threw = true;
  }
  const returned = result?.data?.user ?? null;
  if (
    returned &&
    returned.user_metadata?.provisioning_attempt_id === attempt.id &&
    (returned.email ?? "").trim().toLowerCase() ===
      attempt.metadata.normalized_email
  ) {
    await transitionAttempt(db, attempt, "auth_created", {
      auth_user_id: returned.id,
    });
    return returned;
  }

  let reconciled: Awaited<ReturnType<typeof findAttemptAuthUser>>;
  try {
    reconciled = await findAttemptAuthUser(
      client.auth.admin.listUsers.bind(client.auth.admin),
      attempt,
    );
  } catch {
    throw new ProvisioningReconciliationRequired(
      attempt.id,
      "auth_dispatching",
    );
  }
  if (reconciled.own) {
    await transitionAttempt(db, attempt, "auth_created", {
      auth_user_id: reconciled.own.id,
    });
    return reconciled.own;
  }
  if (!threw && result?.error && reconciled.complete) {
    await transitionAttempt(db, attempt, "failed", {}, true);
    throw new ProvisioningAttemptConflict(
      reconciled.conflicting
        ? "An account already owns this normalized identity"
        : "Auth rejected account creation",
    );
  }
  throw new ProvisioningReconciliationRequired(
    attempt.id,
    "auth_dispatching",
  );
}

export async function compensateProvisioningAttempt(
  db: AttemptDb,
  attempt: ProvisioningAttempt,
  rollback: () => Promise<void>,
): Promise<void> {
  await transitionAttempt(db, attempt, "cleanup_pending");
  try {
    await rollback();
  } catch {
    throw new ProvisioningReconciliationRequired(
      attempt.id,
      "cleanup_pending",
    );
  }
  await transitionAttempt(db, attempt, "failed", {}, true);
}

/** Persist the delivery outbox stage before dispatch; ambiguous sends stay open. */
export async function completeProvisioningWithDelivery(
  db: AttemptDb,
  client: Parameters<typeof deliverAccountSetupOrRollback>[0],
  attempt: ProvisioningAttempt,
  params: AccountSetupDeliveryParams,
  rollback: () => Promise<void>,
): Promise<void> {
  await transitionAttempt(db, attempt, "setup_pending");
  try {
    await deliverAccountSetupOrRollback(
      client,
      params,
      () => compensateProvisioningAttempt(db, attempt, rollback),
    );
  } catch (error) {
    if (
      error instanceof AccountSetupDeliveryError &&
      error.certainty === "in_doubt"
    ) {
      await transitionAttempt(db, attempt, "setup_in_doubt");
      throw new ProvisioningReconciliationRequired(
        attempt.id,
        "setup_in_doubt",
      );
    }
    throw error;
  }
  await transitionAttempt(db, attempt, "completed", {}, true);
}
