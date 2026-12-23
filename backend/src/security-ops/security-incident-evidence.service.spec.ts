import type { PrismaService } from '../prisma/prisma.service';
import { SecurityIncidentEvidenceService } from './security-incident-evidence.service';
import { SecurityIncidentActorsService } from './security-incident-actors.service';
import {
  actorOf,
  SCHOOL_A,
  SCHOOL_B,
  SecurityOpsFakeDb,
  seedProfile,
  TENANT,
} from './security-ops-fake-db.spec-helper';

const REPORTER = '33333333-3333-4333-8333-333333333333';
const FORMER = '66666666-6666-4666-8666-666666666666';
const CURRENT = '88888888-8888-4888-8888-888888888888';
const REVIEWER = '99999999-9999-4999-8999-999999999999';
const INCIDENT = '77777777-7777-4777-8777-777777777777';
const uuid = (n: number) =>
  `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

const t0 = new Date('2026-05-01T09:00:00Z');
const t1 = new Date('2026-05-02T09:00:00Z');
const t2 = new Date('2026-05-03T09:00:00Z');

function setup(periodDays = 365) {
  const db = new SecurityOpsFakeDb();
  for (const p of [REPORTER, FORMER, CURRENT, REVIEWER]) seedProfile(db, p);
  db.seed('security_retention_policies', {
    tenant_id: TENANT,
    organization_id: SCHOOL_A,
    record_kind: 'incident_evidence',
    retention_class: 'incident_lb08',
    period_days: periodDays,
    version: 1,
  });
  const prisma = db as unknown as PrismaService;
  return {
    db,
    evidence: new SecurityIncidentEvidenceService(prisma),
    actors: new SecurityIncidentActorsService(prisma),
  };
}

const report = {
  id: INCIDENT,
  incident_type: 'weapon',
  severity: 'high',
  title: 'Gate report',
  description: 'Alleged item seen at the gate',
  location: 'Block C',
};

describe('SecurityIncidentEvidenceService', () => {
  const day = 24 * 60 * 60_000;
  const later = (from: Date, days: number) =>
    new Date(from.getTime() + days * day);
  const publishPolicy = (
    db: SecurityOpsFakeDb,
    version: number,
    periodDays: number,
    publishedAt: Date,
  ) =>
    db.seed('security_retention_policies', {
      tenant_id: TENANT,
      organization_id: SCHOOL_A,
      record_kind: 'incident_evidence',
      retention_class: 'incident_lb08',
      period_days: periodDays,
      version,
      created_at: publishedAt,
    });

  it('A4: a later, shorter period leaves a recorded incident on its version (F2)', async () => {
    const { db, evidence } = setup(365);
    // Another school's version 1 of the same class must never be the one read.
    db.rows('security_retention_policies').unshift({
      ...db.rows('security_retention_policies')[0],
      id: 'other-school',
      organization_id: SCHOOL_B,
      period_days: 1,
    });
    await evidence.record(actorOf(REPORTER), report, t0);
    publishPolicy(db, 2, 1, later(t0, 5));
    await expect(
      evidence.readEvidence(actorOf(REPORTER), INCIDENT, later(t0, 10)),
    ).resolves.toMatchObject({ reader_role: 'reporter' });
    // A record made under the new version is held to the new period.
    await evidence.record(
      actorOf(REPORTER),
      { ...report, id: uuid(7) },
      later(t0, 10),
    );
    await expect(
      evidence.readEvidence(actorOf(REPORTER), uuid(7), later(t0, 12)),
    ).rejects.toMatchObject({ code: 'SECURITY.INCIDENT.ACCESS_ENDED' });
  });

  it('A4: a later, longer period does not reopen a recorded incident (F2)', async () => {
    const { db, evidence } = setup(1);
    await evidence.record(actorOf(REPORTER), report, t0);
    publishPolicy(db, 2, 365, later(t0, 1));
    await expect(
      evidence.readEvidence(actorOf(REPORTER), INCIDENT, later(t0, 3)),
    ).rejects.toMatchObject({ code: 'SECURITY.INCIDENT.ACCESS_ENDED' });
  });

  it('A4: an incident with no stored version keeps the period published when it was recorded (F2)', async () => {
    const { db, evidence } = setup(365);
    await evidence.record(actorOf(REPORTER), report, t0);
    db.rows('security_incidents')[0].retention_policy_version = null;
    publishPolicy(db, 2, 1, later(t0, 5));
    await expect(
      evidence.readEvidence(actorOf(REPORTER), INCIDENT, later(t0, 10)),
    ).resolves.toMatchObject({ reader_role: 'reporter' });
  });

  it('FR-004: records an allegation with no inference and no external effect', async () => {
    const { db, evidence } = setup();
    const fetchSpy = jest
      .spyOn(globalThis, 'fetch' as never)
      .mockImplementation((() => {
        throw new Error('outbound call from security-ops');
      }) as never);
    try {
      const summary = await evidence.record(actorOf(REPORTER), report, t0);
      expect(summary.external_reports).toEqual([]);
      expect(summary).not.toHaveProperty('risk_score');
      expect(db.rows('security_incidents')[0].description).toBe(
        '[restricted evidence]',
      );
      expect(fetchSpy).not.toHaveBeenCalled();
    } finally {
      fetchSpy.mockRestore();
    }
    await expect(
      evidence.record(
        actorOf(REPORTER),
        { ...report, id: uuid(5), risk_score: 9 } as never,
        t0,
      ),
    ).rejects.toMatchObject({ code: 'SECURITY.INCIDENT.INFERENCE_FORBIDDEN' });
  });

  it('FR-005 US-33.3: follows current actors: a former handler is denied, a current one reads', async () => {
    const { evidence, actors } = setup();
    await evidence.record(actorOf(REPORTER), report, t0);
    const review = actorOf(REVIEWER);
    await actors.change(
      review,
      INCIDENT,
      {
        intent_id: uuid(1),
        principal_id: FORMER,
        role: 'handler',
        action: 'add',
      },
      t0,
    );
    await expect(
      evidence.readEvidence(actorOf(FORMER), INCIDENT, t0),
    ).resolves.toMatchObject({ reader_role: 'handler' });
    await actors.change(
      review,
      INCIDENT,
      {
        intent_id: uuid(2),
        principal_id: FORMER,
        role: 'handler',
        action: 'end',
      },
      t1,
    );
    await actors.change(
      review,
      INCIDENT,
      {
        intent_id: uuid(3),
        principal_id: CURRENT,
        role: 'handler',
        action: 'add',
      },
      t1,
    );
    await expect(
      evidence.readEvidence(actorOf(FORMER), INCIDENT, t2),
    ).rejects.toMatchObject({ code: 'SECURITY.INCIDENT.ACCESS_ENDED' });
    await expect(
      evidence.readEvidence(actorOf(CURRENT), INCIDENT, t2),
    ).resolves.toMatchObject({ reader_role: 'handler' });
    await expect(
      evidence.readEvidence(review, INCIDENT, t2),
    ).rejects.toMatchObject({ code: 'SECURITY.RECORD.NOT_FOUND' });
    await expect(
      evidence.readEvidence(actorOf(REPORTER, SCHOOL_B), INCIDENT, t2),
    ).rejects.toMatchObject({ code: 'SECURITY.RECORD.NOT_FOUND' });
  });

  it('FR-006: appends corrections as versions and ends all reads at retention expiry', async () => {
    const { db, evidence } = setup(1);
    await evidence.record(actorOf(REPORTER), report, t0);
    const appended = await evidence.appendEvidence(
      actorOf(REPORTER),
      INCIDENT,
      {
        intent_id: uuid(4),
        description: 'Corrected account',
        reason: 'clarified',
      },
      t0,
    );
    expect(appended.version).toBe(2);
    const read = await evidence.readEvidence(actorOf(REPORTER), INCIDENT, t0);
    expect(read.versions.map((v) => v.description)).toEqual([
      'Alleged item seen at the gate',
      'Corrected account',
    ]);
    await expect(
      evidence.readEvidence(actorOf(REPORTER), INCIDENT, t2),
    ).rejects.toMatchObject({ code: 'SECURITY.INCIDENT.ACCESS_ENDED' });
    db.rows('security_incidents')[0].legal_hold = true;
    await expect(
      evidence.readEvidence(actorOf(REPORTER), INCIDENT, t2),
    ).resolves.toBeDefined();
  });

  it('FR-006: collects no incident evidence without a retention policy row', async () => {
    const db = new SecurityOpsFakeDb();
    const evidence = new SecurityIncidentEvidenceService(
      db as unknown as PrismaService,
    );
    await expect(
      evidence.record(actorOf(REPORTER), report, t0),
    ).rejects.toMatchObject({ code: 'SECURITY.RETENTION.UNCONFIGURED' });
  });
});
