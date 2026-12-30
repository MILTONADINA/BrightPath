import 'reflect-metadata';
import { MODULE_METADATA } from '@nestjs/common/constants';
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
  ) as { useClass?: unknown } | undefined;

describe('tertiary module wiring', () => {
  it('the tertiary module registers its controllers and the identifier service', () => {
    expect(
      (Reflect.getMetadata(MODULE_METADATA.CONTROLLERS, TertiaryModule) ?? [])
        .length,
    ).toBeGreaterThan(0);
    expect(providers(TertiaryModule)).toContain(TertiaryIdentifierService);
  });

  it('the attendance module binds only the fail-closed stores', () => {
    expect(
      bound(TertiaryAttendanceModule, TertiaryAttendanceStore)?.useClass,
    ).toBe(DisabledTertiaryAttendanceStore);
    expect(
      bound(TertiaryAttendanceModule, TertiaryAttendanceEvidenceStore)
        ?.useClass,
    ).toBe(DisabledTertiaryAttendanceEvidenceStore);
  });
});
