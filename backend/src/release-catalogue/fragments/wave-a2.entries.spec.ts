/**
 * Wiring wave a2 release-catalogue entries: one exact DISABLED entry for every
 * new operation, each passing the catalogue's own entry rules, and the same
 * entries carried by the shared catalogue.
 */
import 'reflect-metadata';
import { ParticipationDefinitionController } from '../../analytics/participation-definition.controller';
import { SubjectCatalogueController } from '../../billing/subject-catalogue.controller';
import { authenticationClassFindings } from '../../common/release-operation-authentication-class.helper';
import {
  validateCatalogue,
  validateCatalogueEntry,
} from '../../common/release-operation-catalogue.helper';
import { AcademicProgrammeController } from '../../institution-rules/academic-programme.controller';
import { LocalePolicyJurisdictionLifecycleController } from '../../locale-policy/locale-policy-jurisdiction-lifecycle.controller';
import { LocalePolicyLegalHoldController } from '../../locale-policy/locale-policy-legal-hold.controller';
import { LocalePolicyVariantLifecycleController } from '../../locale-policy/locale-policy-variant-lifecycle.controller';
import { discoverReleaseControllers } from '../adr007-release-inventory.helper';
import { handlerBindings } from '../release-catalogue-binding.helper';
import {
  buildGateIndex,
  decideCatalogueGate,
} from '../release-catalogue-gate.helper';
import { RELEASE_CATALOGUE_ENTRIES } from '../release-catalogue.entries';
import { WAVE_A2_CATALOGUE_ENTRIES } from './wave-a2.entries';

const mounted = discoverReleaseControllers([
  LocalePolicyVariantLifecycleController,
  LocalePolicyJurisdictionLifecycleController,
  LocalePolicyLegalHoldController,
  SubjectCatalogueController,
  AcademicProgrammeController,
  ParticipationDefinitionController,
])
  .flatMap((controller) =>
    controller.handlers.flatMap((handler) =>
      handlerBindings(controller.metatype, handler),
    ),
  )
  .sort();

const ids = WAVE_A2_CATALOGUE_ENTRIES.map(
  (entry) => entry.catalogue_operation_id,
);

describe('wiring wave a2 release-catalogue entries', () => {
  it('holds exactly one entry for every operation of the wave', () => {
    expect(mounted).toHaveLength(24);
    expect(
      WAVE_A2_CATALOGUE_ENTRIES.map((entry) => entry.binding).sort(),
    ).toEqual(mounted);
    expect(new Set(ids).size).toBe(24);
  });

  it('passes the catalogue entry, authentication-class and dependency rules', () => {
    expect(WAVE_A2_CATALOGUE_ENTRIES.flatMap(validateCatalogueEntry)).toEqual(
      [],
    );
    expect(authenticationClassFindings(WAVE_A2_CATALOGUE_ENTRIES)).toEqual([]);
    const verdict = validateCatalogue(
      WAVE_A2_CATALOGUE_ENTRIES,
      mounted.map((binding) => ({ binding, artifact_member: 'backend' })),
      ['backend'],
    );
    expect(verdict.findings).toEqual([]);
  });

  it('is carried unchanged by the shared catalogue, with no id or binding taken twice', () => {
    for (const entry of WAVE_A2_CATALOGUE_ENTRIES) {
      const shared = RELEASE_CATALOGUE_ENTRIES.filter(
        (candidate) =>
          candidate.catalogue_operation_id === entry.catalogue_operation_id ||
          candidate.binding === entry.binding,
      );
      expect(shared).toEqual([entry]);
    }
  });

  it('leaves every operation disabled: nothing admitted means refused', () => {
    const index = buildGateIndex(RELEASE_CATALOGUE_ENTRIES);
    for (const binding of mounted) {
      expect(
        decideCatalogueGate({ binding, index, admitted: new Set() }),
      ).toMatchObject({
        allow: false,
        code: 'RELEASE.OPERATION.DISABLED',
        // Listed and not admitted, which an unlisted binding would not answer.
        reason: 'NOT_ADMITTED',
      });
    }
  });
});
