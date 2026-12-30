/**
 * Feature 55: the typed columns of each governed record family. A record is
 * written field by field and read back from those columns, never from JSON. A
 * value of the wrong type, or a family with no columns, fails closed.
 */
export const CALLBACK_ACCOUNT_FAMILY = 'provider_callback_account';

const invalid = () =>
  new Error('GOVERNED_CONTENT_INVALID: unreadable record content');

function fields(content: unknown) {
  if (typeof content !== 'object' || content === null) throw invalid();
  const values = new Map<string, unknown>(Object.entries(content));
  const text = (key: string): string => {
    const value = values.get(key);
    if (typeof value !== 'string') throw invalid();
    return value;
  };
  const count = (key: string): number => {
    const value = values.get(key);
    if (typeof value !== 'number' || !Number.isFinite(value)) throw invalid();
    return value;
  };
  const flag = (key: string): boolean => {
    const value = values.get(key);
    if (typeof value !== 'boolean') throw invalid();
    return value;
  };
  const list = (key: string): string[] => {
    const value = values.get(key);
    if (!Array.isArray(value)) throw invalid();
    return value.map((entry: unknown) => {
      if (typeof entry !== 'string') throw invalid();
      return entry;
    });
  };
  const nullable = <T>(read: (key: string) => T, key: string): T | null =>
    values.get(key) === null ? null : read(key);
  return { text, count, flag, list, nullable };
}

const catalogueColumns = (content: unknown) => {
  const f = fields(content);
  return {
    catalogue_operation_id: f.text('catalogueOperationId'),
    operation_class: f.text('operationClass'),
    artifact_member: f.text('artifactMember'),
    binding: f.text('binding'),
    requirement_id: f.text('requirementId'),
    acceptance_ids: f.list('acceptanceIds'),
    scope_kind: f.text('scopeKind'),
    data_class: f.text('dataClass'),
    effect_class: f.text('effectClass'),
    authn_class: f.text('authnClass'),
    dependencies: f.list('dependencies'),
    gates: f.list('gates'),
    audit_policy: f.text('auditPolicy'),
    recovery_path: f.text('recoveryPath'),
    digest: f.text('digest'),
  };
};

const webhookColumns = (content: unknown) => {
  const f = fields(content);
  return {
    outbox_retention_days: f.count('outboxRetentionDays'),
    history_retention_days: f.count('historyRetentionDays'),
    decision_ref: f.text('decisionRef'),
  };
};

const jobColumns = (content: unknown) => {
  const f = fields(content);
  return {
    queue: f.text('queue'),
    completed_retention_days: f.count('completedRetentionDays'),
    terminal_retention_days: f.count('terminalRetentionDays'),
    effective_at: new Date(f.text('effectiveAt')),
    reason: f.text('reason'),
  };
};

const holdColumns = (content: unknown) => {
  const f = fields(content);
  const expiresAt = f.nullable(f.text, 'expiresAt');
  return {
    action: f.text('action'),
    target_type: f.text('targetType'),
    target_id: f.text('targetId'),
    hold_ref: f.text('holdRef'),
    purpose: f.text('purpose'),
    legal_hold: f.flag('legalHold'),
    expires_at: expiresAt === null ? null : new Date(expiresAt),
  };
};

const examColumns = (content: unknown) => {
  const f = fields(content);
  return {
    action: f.text('action'),
    student_id: f.text('studentId'),
    subject_id: f.text('subjectId'),
    exam_year: f.count('year'),
    mean_score: f.nullable(f.count, 'meanScore'),
    grade: f.nullable(f.text, 'grade'),
    points: f.nullable(f.count, 'points'),
    stream: f.nullable(f.text, 'stream'),
  };
};

type Stored<F extends (content: unknown) => object> = ReturnType<F> | null;

export interface PlatformFields {
  family: string;
  catalogue_entry?: Stored<typeof catalogueColumns>;
  webhook_retention?: Stored<typeof webhookColumns>;
  job_retention?: Stored<typeof jobColumns>;
}

export interface SchoolFields {
  family: string;
  evidence_hold?: Stored<typeof holdColumns>;
  /** A numeric column reads back as a decimal object. */
  exam_result?:
    | (Omit<ReturnType<typeof examColumns>, 'mean_score'> & {
        mean_score: number | { toString(): string } | null;
      })
    | null;
}

export interface CallbackFields {
  tenant_id: string;
  provider_operation: string;
  environment: string;
  provider_account_ref: string;
  key_refs: string[];
  enabled: boolean;
  school?: { organization_id: string } | null;
}

/** The nested write of a platform-wide family's typed row. */
export function platformChild(family: string, content: unknown) {
  if (family === 'operation_catalogue_entry')
    return { catalogue_entry: { create: catalogueColumns(content) } };
  if (family === 'webhook_retention')
    return { webhook_retention: { create: webhookColumns(content) } };
  if (family === 'job_retention')
    return { job_retention: { create: jobColumns(content) } };
  throw invalid();
}

/** The nested write of a school family's typed row. */
export function schoolChild(family: string, content: unknown) {
  if (family === 'evidence_hold')
    return { evidence_hold: { create: holdColumns(content) } };
  if (family === 'national_exam_result')
    return { exam_result: { create: examColumns(content) } };
  throw invalid();
}

/** The callback route's columns; a school is a row only when there is one. */
export function callbackColumns(content: unknown) {
  const f = fields(content);
  const organization_id = f.nullable(f.text, 'organizationId');
  return {
    tenant_id: f.text('tenantId'),
    provider_operation: f.text('providerOperation'),
    environment: f.text('environment'),
    provider_account_ref: f.text('providerAccountRef'),
    key_refs: f.list('keyRefs'),
    enabled: f.flag('enabled'),
    ...(organization_id ? { school: { create: { organization_id } } } : {}),
  };
}

export function callbackContent(row: CallbackFields) {
  return {
    providerOperation: row.provider_operation,
    environment: row.environment,
    providerAccountRef: row.provider_account_ref,
    tenantId: row.tenant_id,
    organizationId: row.school?.organization_id ?? null,
    keyRefs: row.key_refs,
    enabled: row.enabled,
  };
}

export function platformContent(row: PlatformFields) {
  const c = row.catalogue_entry;
  if (row.family === 'operation_catalogue_entry' && c)
    return {
      catalogueOperationId: c.catalogue_operation_id,
      operationClass: c.operation_class,
      artifactMember: c.artifact_member,
      binding: c.binding,
      requirementId: c.requirement_id,
      acceptanceIds: c.acceptance_ids,
      scopeKind: c.scope_kind,
      dataClass: c.data_class,
      effectClass: c.effect_class,
      authnClass: c.authn_class,
      dependencies: c.dependencies,
      gates: c.gates,
      auditPolicy: c.audit_policy,
      recoveryPath: c.recovery_path,
      digest: c.digest,
    };
  const w = row.webhook_retention;
  if (row.family === 'webhook_retention' && w)
    return {
      outboxRetentionDays: w.outbox_retention_days,
      historyRetentionDays: w.history_retention_days,
      decisionRef: w.decision_ref,
    };
  const j = row.job_retention;
  if (row.family === 'job_retention' && j)
    return {
      queue: j.queue,
      completedRetentionDays: j.completed_retention_days,
      terminalRetentionDays: j.terminal_retention_days,
      effectiveAt: j.effective_at.toISOString(),
      reason: j.reason,
    };
  throw invalid();
}

export function schoolContent(row: SchoolFields) {
  const h = row.evidence_hold;
  if (row.family === 'evidence_hold' && h)
    return {
      action: h.action,
      targetType: h.target_type,
      targetId: h.target_id,
      holdRef: h.hold_ref,
      purpose: h.purpose,
      legalHold: h.legal_hold,
      expiresAt: h.expires_at?.toISOString() ?? null,
    };
  const e = row.exam_result;
  if (row.family === 'national_exam_result' && e)
    return {
      action: e.action,
      studentId: e.student_id,
      subjectId: e.subject_id,
      year: e.exam_year,
      meanScore: e.mean_score === null ? null : Number(e.mean_score),
      grade: e.grade,
      points: e.points,
      stream: e.stream,
    };
  throw invalid();
}
