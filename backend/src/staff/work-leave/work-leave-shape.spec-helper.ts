import { SCOPE } from '../employment-case-shape.spec-helper';
import {
  ACTOR,
  StaffMemoryDb,
  TENANT,
  seedStaff,
} from '../staff-memory-prisma.spec-helper';
import type { WorkLeaveFullDeps } from './work-leave-deps.provider';
import type { WorkLeaveActor } from './work-leave-access.helper';
import {
  UNCONFIGURED_WORK_LEAVE_PORTS,
  type WorkLeavePorts,
} from './work-leave-ports';

export const SUBJECT_USER = '33333333-3333-4333-8333-333333333333';

export const shapeActor: WorkLeaveActor = {
  tenantId: TENANT,
  actorUserId: ACTOR,
};

/**
 * The work-and-leave response-shape world (INV-CONTRACT-023): the real helpers
 * over an in-memory Prisma whose rows carry every schema column, the actor
 * granted in one school, a verified-unconflicted conflict port, and a subject
 * staff member who is not the actor.
 */
export function workLeaveShapeWorld(ports: Partial<WorkLeavePorts> = {}) {
  const db = new StaffMemoryDb();
  db.seed('tenants', { id: TENANT, timezone: 'UTC' });
  const subject = seedStaff(db, { user_id: SUBJECT_USER });
  const deps = {
    prisma: db.client(),
    audit: { logAwait: () => Promise.resolve(undefined) },
    grants: { scopeFor: () => Promise.resolve(SCOPE) },
    ports: {
      ...UNCONFIGURED_WORK_LEAVE_PORTS,
      conflicts: { isConflicted: () => Promise.resolve(false) },
      ...ports,
    },
  } as never as WorkLeaveFullDeps;
  return { db, deps, subject, staffId: subject.id as string };
}
