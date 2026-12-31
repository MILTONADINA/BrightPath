import type { PrismaClient } from '@prisma/client';
import { releaseRuntimeEnvironment } from '../common/guards/release-evidence-admission.helper';
import { PrismaService } from '../prisma/prisma.service';
import {
  DisabledTertiaryAttendanceEvidenceStore,
  TertiaryAttendanceEvidenceStore,
} from './tertiary-attendance-evidence-flow.helper';
import {
  PrismaTertiaryAttendanceEvidenceStore,
  PrismaTertiaryAttendanceStore,
} from './tertiary-attendance-prisma-store.helper';
import {
  DisabledTertiaryAttendanceStore,
  TertiaryAttendanceStore,
} from './tertiary-attendance-store.port';
import { AttendanceNamedApprovers } from './tertiary-attendance-policy.helper';

type Environment = Readonly<Record<string, string | undefined>>;

/**
 * Persistence is bound only where the runtime names itself development or test.
 * Every other label, including an unset one and any hosted deployment, keeps
 * the providers that refuse each call. Binding grants no admission: the
 * admission service still denies every operation.
 */
function persistenceRuntime(env: Environment): boolean {
  const label = releaseRuntimeEnvironment(env);
  return label === 'node:development' || label === 'node:test';
}

/** Without approvers the stores keep their default, which names nobody. */
export function attendanceStoreFor(
  db: PrismaClient,
  env: Environment,
  approvers?: AttendanceNamedApprovers,
): TertiaryAttendanceStore {
  return persistenceRuntime(env)
    ? new PrismaTertiaryAttendanceStore(db, approvers)
    : new DisabledTertiaryAttendanceStore();
}

export function attendanceEvidenceStoreFor(
  db: PrismaClient,
  env: Environment,
  approvers?: AttendanceNamedApprovers,
): TertiaryAttendanceEvidenceStore {
  return persistenceRuntime(env)
    ? new PrismaTertiaryAttendanceEvidenceStore(db, approvers)
    : new DisabledTertiaryAttendanceEvidenceStore();
}

export const TERTIARY_ATTENDANCE_STORE_PROVIDER = {
  provide: TertiaryAttendanceStore,
  useFactory: (db: PrismaClient, approvers?: AttendanceNamedApprovers) =>
    attendanceStoreFor(db, process.env, approvers),
  inject: [PrismaService, AttendanceNamedApprovers],
};

export const TERTIARY_ATTENDANCE_EVIDENCE_STORE_PROVIDER = {
  provide: TertiaryAttendanceEvidenceStore,
  useFactory: (db: PrismaClient, approvers?: AttendanceNamedApprovers) =>
    attendanceEvidenceStoreFor(db, process.env, approvers),
  inject: [PrismaService, AttendanceNamedApprovers],
};
