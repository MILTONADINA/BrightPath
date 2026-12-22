import { BackupModule } from './backup.module';
import { BackupController } from './backup.controller';
import { BackupService } from './backup.service';
import {
  PROVIDER_EFFECT_LOOKUP,
  UnconfiguredProviderEffectLookup,
} from './backup-restore-reconcile.helper';

describe('BackupModule', () => {
  it('routes only BackupController and exports only BackupService', () => {
    expect(Reflect.getMetadata('controllers', BackupModule)).toEqual([
      BackupController,
    ]);
    expect(Reflect.getMetadata('exports', BackupModule)).toEqual([
      BackupService,
    ]);
  });

  it('Feature 81 FR-001: binds no live provider adapter (post-restore effects stay INDETERMINATE)', () => {
    const providers = Reflect.getMetadata('providers', BackupModule) as Array<
      unknown | { provide?: unknown; useClass?: unknown }
    >;
    const lookup = providers.find(
      (p): p is { provide: unknown; useClass?: unknown } =>
        typeof p === 'object' &&
        p !== null &&
        'provide' in p &&
        p.provide === PROVIDER_EFFECT_LOOKUP,
    );
    expect(lookup?.useClass).toBe(UnconfiguredProviderEffectLookup);
  });
});
