// Repository-level persistence probe, invoked only by the host repo-contract battery.
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { replayChain } from '../../../../scripts/lib/pglite-whole-chain-replay.mjs';

const require = createRequire(import.meta.url);
require('ts-node/register/transpile-only');
const { Pool } = require('pg');
const { PrismaPg } = require('@prisma/adapter-pg');
const { PrismaClient } = require('@prisma/client');
const { LmsEvidenceWriter } = require('./lms-evidence-write.helper');
const {
  LmsDiscussionPolicyLifecycleService,
} = require('./lms-discussion-policy-lifecycle.service');
const {
  LmsCompletionEvidenceLifecycleService,
} = require('./lms-completion-evidence-lifecycle.service');
const {
  LmsMeasurementEvidenceLifecycleService,
} = require('./lms-measurement-evidence-lifecycle.service');
const {
  LmsMediaRepresentationLifecycleService,
} = require('./lms-media-representation-lifecycle.service');
const {
  LmsUnlockingOverrideService,
} = require('../lms-unlocking-override.service');
const { LmsUnlockingStateService } = require('../lms-unlocking-state.service');
const { LmsUnlockingGraphService } = require('../lms-unlocking-graph.service');
const {
  LMS_ACCESSIBILITY_CHECKS,
} = require('../../common/graph-lms-offline-evidence-policy-helper');

const { db, files, failures } = await replayChain(
  fileURLToPath(new URL('../../../../supabase/migrations/', import.meta.url)),
);
assert.deepEqual(failures, []);
console.log(
  `LMS_EVIDENCE_REPLAY migrations=${files.length} failures=${failures.length}`,
);
// Real Prisma SQL over PGlite; no TCP connection, no provider or hosted project.
const pool = new Pool();
pool.query = async (config) => {
  const text = typeof config === 'string' ? config : config.text;
  const result = await db.query(
    text,
    typeof config === 'string' ? [] : config.values,
  );
  return {
    fields: result.fields,
    rowCount: result.affectedRows,
    rows: result.rows.map((row) =>
      result.fields.map((field) => {
        const value = row[field.name];
        if (value instanceof Date) return value.toISOString();
        if (typeof value === 'bigint') return value.toString();
        if (value !== null && [114, 3802].includes(field.dataTypeID))
          return JSON.stringify(value);
        return value;
      }),
    ),
  };
};
pool.connect = async () =>
  Object.assign(new EventEmitter(), { query: pool.query, release() {} });
const prisma = new PrismaClient({ adapter: new PrismaPg(pool) });
const id = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const tenant = id(101),
  school = id(102),
  author = id(103),
  approver = id(104);
const course = id(105),
  unit = id(106),
  material = id(107),
  learner = id(108);
const actor = {
  tenantId: tenant,
  personId: approver,
  organizationIds: [school],
};
const command = {
  organizationId: school,
  intentId: id(1),
  baseVersion: 0,
  preparedBy: author,
  reason: 'Institution review',
  evidenceRef: 'retained-run-1',
};
try {
  await db.query(
    `INSERT INTO public.tenants (id,name,type,slug,country_code) VALUES ($1,'Synthetic institution','school','lms-evidence-test','KE')`,
    [tenant],
  );
  await db.transaction(async (tx) => {
    await tx.query(
      `INSERT INTO public.organizations (id,tenant_id,name,type) VALUES ($1,$2,'Synthetic school','school')`,
      [school, tenant],
    );
    await tx.query(
      `INSERT INTO public.schools (tenant_id,organization_id,name,type,level) VALUES ($1,$2,'Synthetic school','k12','secondary')`,
      [tenant, school],
    );
  });
  await db.query(`INSERT INTO auth.users (id) VALUES ($1),($2)`, [
    author,
    approver,
  ]);
  await db.query(
    `INSERT INTO public.profiles (id,tenant_id,organization_id) VALUES ($1,$3,$4),($2,$3,$4) ON CONFLICT (id) DO UPDATE SET tenant_id=excluded.tenant_id, organization_id=excluded.organization_id`,
    [author, approver, tenant, school],
  );
  await db.query(
    `INSERT INTO public.courses (id,tenant_id,course_code,course_name,credit_hours,level) VALUES ($1,$2,'SYN-1','Synthetic course',1,1)`,
    [course, tenant],
  );
  await db.query(
    `INSERT INTO public.course_units (id,tenant_id,course_id,unit_code,unit_name) VALUES ($1,$2,$3,'SYN-U1','Synthetic unit')`,
    [unit, tenant, course],
  );
  const year = await db.query(
    `INSERT INTO public.academic_years (id,tenant_id,name,start_date,end_date,status) VALUES ($1,$2,'Synthetic year','2026-01-01','2026-12-31','active') RETURNING id`,
    [id(109), tenant],
  );
  await db.query(
    `INSERT INTO public.course_offerings (tenant_id,organization_id,course_id,academic_year_id,semester) VALUES ($1,$2,$3,$4,1)`,
    [tenant, school, course, year.rows[0].id],
  );
  await db.query(
    `INSERT INTO public.users (id,tenant_id,email,first_name,last_name) VALUES ($1,$3,'author@example.invalid','Synthetic','Author'),($2,$3,'approver@example.invalid','Synthetic','Approver') ON CONFLICT (id) DO NOTHING`,
    [author, approver, tenant],
  );
  await db.query(
    `INSERT INTO public.course_materials (id,tenant_id,organization_id,course_id,material_type,title,uploaded_by) VALUES ($1,$2,$3,$4,'audio','Synthetic material',$5)`,
    [material, tenant, school, course, author],
  );
  const authority = {
    isNamedApprover: async () => true,
    isOperationAdmitted: async () => true,
  };
  const writer = new LmsEvidenceWriter(prisma, authority);
  const policies = new LmsDiscussionPolicyLifecycleService(writer, {
    resolve: async (_tx, tenantId, organizationId, evidenceRef) => {
      assert.equal(tenantId, tenant);
      assert.equal(organizationId, school);
      assert.equal(evidenceRef, 'retained-run-1');
      return {
        preparedBy: author,
        appealWindowDays: 3,
        quarantineHidesDescendants: false,
      };
    },
  });
  const policy = {
    ...command,
    appealWindowDays: 3,
    quarantineHidesDescendants: false,
  };
  const signed = await policies.publish(actor, policy);
  assert.deepEqual(await policies.publish(actor, policy), signed);
  assert.equal(
    await prisma.lms_discussion_policy_versions.count({
      where: { tenant_id: tenant, organization_id: school },
    }),
    1,
  );
  const completionCommand = {
    ...command,
    intentId: id(2),
    courseId: course,
    moduleId: unit,
    learnerId: learner,
    outcomeRef: 'retained-outcome-1',
    criterionVersion: 'criterion-1',
    sourceVersion: 'source-1',
  };
  let completionState = 'complete';
  const completions = new LmsCompletionEvidenceLifecycleService(writer, {
    resolve: async () => ({
      ...completionCommand,
      tenantId: tenant,
      state: completionState,
      source: 'approved-assessment',
      evaluatedAt: new Date('2026-01-01'),
    }),
  });
  await completions.record(actor, completionCommand);
  completionState = 'revoked';
  await completions.record(actor, {
    ...completionCommand,
    intentId: id(3),
    baseVersion: 1,
  });
  const completionRows = await prisma.lms_completion_evidence.findMany({
    where: { tenant_id: tenant, organization_id: school, learner_id: learner },
    orderBy: { evidence_version: 'asc' },
  });
  assert.equal(completionRows.length, 2);
  assert.equal(completionRows[0].revoked_at, null);
  assert.ok(completionRows[1].revoked_at instanceof Date);
  const measurementCommand = {
    ...command,
    intentId: id(4),
    profileId: 'profile-1',
    journey: 'read',
    artifactHash: 'a'.repeat(64),
    thresholdsVersion: 'thresholds-1',
  };
  const measurements = new LmsMeasurementEvidenceLifecycleService(writer, {
    resolve: async () => ({
      profileId: 'profile-1',
      preparedBy: author,
      tool: 'retained-runner',
      facts: {
        journey: 'read',
        artifactHash: 'a'.repeat(64),
        deviceModel: 'cohort-phone',
        deviceRamMb: 2048,
        networkProfile: 'adverse',
        downlinkKbps: 100,
        rttMs: 500,
        bytes: 1000,
        latencyMs: 10,
        memoryMb: 20,
        batteryPct: 1,
        accessibilityMode: true,
        thresholdsVersion: 'thresholds-1',
      },
      cohort: {
        deviceModel: 'cohort-phone',
        maxDeviceRamMb: 3072,
        networkProfile: 'adverse',
        maxDownlinkKbps: 500,
        minRttMs: 300,
      },
      thresholds: {
        version: 'thresholds-1',
        maxBytes: 2000,
        maxLatencyMs: 100,
        maxMemoryMb: 100,
        maxBatteryPct: 2,
        degradationRef: 'connected-text',
      },
      accessibility: {
        results: Object.fromEntries(
          LMS_ACCESSIBILITY_CHECKS.map((check) => [check, 'pass']),
        ),
        hasMedia: true,
        hasAssessment: true,
        minTouchTargetPx: 48,
        touchTargetExceptionRef: null,
      },
    }),
  });
  const measurement = await measurements.record(actor, measurementCommand);
  const mediaCommand = {
    ...command,
    intentId: id(5),
    materialId: material,
    profileId: 'profile-1',
    artifactHash: 'a'.repeat(64),
    measurementId: measurement.id,
  };
  const media = new LmsMediaRepresentationLifecycleService(writer, {
    resolve: async () => ({
      ...mediaCommand,
      tenantId: tenant,
      codec: 'measured-audio',
      container: 'measured',
      byteSize: 1000n,
      decodeCostOk: true,
      compatible: true,
      alternativeRef: 'accessible-text-1',
      licenceDownloadAllowed: false,
      privacyDownloadAllowed: false,
      downloadExpiresAt: null,
      storageAuthorityRef: null,
    }),
  });
  await media.record(actor, mediaCommand);
  assert.equal(
    await prisma.lms_media_representations.count({
      where: {
        tenant_id: tenant,
        organization_id: school,
        material_id: material,
      },
    }),
    1,
  );
  assert.equal(
    await prisma.audit_facts.count({
      where: { tenant_id: tenant, organization_id: school },
    }),
    5,
  );
  console.log(
    'LMS_EVIDENCE_PERSISTENCE jobs=J183,J186,J188,J189 policy=1 completion=2 measurement=1 media=1 audit_facts=5 replay=identical',
  );
  // FR-014.a: the override write and the order of the two database stamps.
  const dependent = id(110);
  await db.query(
    `INSERT INTO public.course_units (id,tenant_id,course_id,unit_code,unit_name) VALUES ($1,$2,$3,'SYN-U2','Synthetic dependent unit')`,
    [dependent, tenant, course],
  );
  await prisma.lms_prerequisite_graph_versions.create({
    data: {
      tenant_id: tenant,
      organization_id: school,
      course_id: course,
      version: 1,
      edges: [{ module_id: dependent, requires_module_id: unit }],
      intent_id: id(7),
      request_digest: 'a'.repeat(64),
      created_by: approver,
    },
  });
  const states = new LmsUnlockingStateService(prisma);
  const unlocked = async () =>
    (
      await states.state(
        { tenantId: tenant, actorId: learner, organizationIds: [school] },
        course,
        { organization_id: school },
      )
    ).modules.find((m) => m.module_id === dependent).unlocked;
  assert.equal(await unlocked(), false);
  const overrides = new LmsUnlockingOverrideService(prisma, {
    has: async () => true,
  });
  await overrides.override(
    { tenantId: tenant, actorId: approver, organizationIds: [school] },
    course,
    {
      intent_id: id(8),
      organization_id: school,
      kind: 'completion',
      module_id: unit,
      learner_id: learner,
      corrected_version: 1,
      seen_evidence_version: 2,
      reason: 'revocation was an error',
    },
  );
  const written = await prisma.lms_unlock_overrides.findFirst({
    where: { tenant_id: tenant, organization_id: school, intent_id: id(8) },
  });
  assert.ok(written.created_at >= completionRows[1].created_at);
  assert.equal(await unlocked(), true);
  await completions.record(actor, {
    ...completionCommand,
    intentId: id(6),
    baseVersion: 2,
  });
  assert.equal(await unlocked(), false);
  console.log(
    'LMS_UNLOCK_OVERRIDE_PERSISTENCE revoked=locked override=unlocked later_revocation=locked',
  );
  // FR-014: a prerequisite override against the two database stamps.
  const graphs = new LmsUnlockingGraphService(prisma);
  const corrector = {
    tenantId: tenant,
    actorId: approver,
    organizationIds: [school],
  };
  const edges = [{ module_id: dependent, requires_module_id: unit }];
  const saveGraph = (intent, base, saved) =>
    graphs.saveGraph(corrector, course, {
      intent_id: id(intent),
      organization_id: school,
      base_version: base,
      edges: saved,
    });
  const pin = (intent, actorId) =>
    overrides.override({ ...corrector, actorId }, course, {
      intent_id: id(intent),
      organization_id: school,
      kind: 'prerequisite',
      module_id: dependent,
      corrected_version: 2,
      reason: 'synthetic prerequisite correction',
    });
  await saveGraph(120, 1, []);
  await saveGraph(121, 2, edges);
  assert.equal(await unlocked(), false);
  await pin(122, learner);
  assert.equal(await unlocked(), false);
  await pin(123, approver);
  assert.equal(await unlocked(), true);
  await saveGraph(124, 3, edges);
  assert.equal(await unlocked(), false);
  console.log(
    'LMS_PREREQUISITE_OVERRIDE_PERSISTENCE own=locked other=unlocked newer_graph=locked',
  );
} finally {
  await prisma.$disconnect();
  await pool.end();
  await db.close();
}
