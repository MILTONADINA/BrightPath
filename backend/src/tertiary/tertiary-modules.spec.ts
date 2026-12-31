import 'reflect-metadata';
import { MODULE_METADATA } from '@nestjs/common/constants';
import type { PrismaClient } from '@prisma/client';
import { database } from '../tertiary-attendance/tertiary-attendance-prisma-components.spec-helper';
import { TertiaryAttendanceModule } from '../tertiary-attendance/tertiary-attendance.module';
import {
  DisabledTertiaryAttendanceStore,
  TertiaryAttendanceStore,
} from '../tertiary-attendance/tertiary-attendance-store.port';
import {
  TertiaryAttendanceEvidenceStore,
  DisabledTertiaryAttendanceEvidenceStore,
} from '../tertiary-attendance/tertiary-attendance-evidence-flow.helper';
import { TertiaryModule } from './tertiary.module';
import { TertiaryIdentifierService } from './tertiary-identifier.service';

type Provider = { provide?: unknown; useClass?: unknown } | unknown;
const providers = (m: object) =>
  (Reflect.getMetadata(MODULE_METADATA.PROVIDERS, m) ?? []) as Provider[];
const bound = (m: object, token: unknown) =>
  providers(m).find(
    (p) =>
      typeof p === 'object' &&
      p !== null &&
      (p as { provide?: unknown }).provide === token,
  ) as { useFactory?: (db: PrismaClient) => unknown } | undefined;

describe('tertiary module wiring', () => {
  it('the tertiary module registers its controllers and the identifier service', () => {
    expect(
      (Reflect.getMetadata(MODULE_METADATA.CONTROLLERS, TertiaryModule) ?? [])
        .length,
    ).toBeGreaterThan(0);
    expect(providers(TertiaryModule)).toContain(TertiaryIdentifierService);
  });

  it('a release runtime resolves the attendance module to the fail-closed stores', () => {
    const resolve = (token: unknown) =>
      bound(TertiaryAttendanceModule, token)?.useFactory?.(database());
    const previous = process.env.NODE_ENV;
    process.env.NODE_ENV = 'production';
    try {
      expect(resolve(TertiaryAttendanceStore)).toBeInstanceOf(
        DisabledTertiaryAttendanceStore,
      );
      expect(resolve(TertiaryAttendanceEvidenceStore)).toBeInstanceOf(
        DisabledTertiaryAttendanceEvidenceStore,
      );
    } finally {
      process.env.NODE_ENV = previous;
    }
  });
});
