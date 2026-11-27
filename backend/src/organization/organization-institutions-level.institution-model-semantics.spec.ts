/**
 * BP-INSTITUTION-MODEL-SEMANTICS-001 (feature 62: type, level and accreditation
 * are per-leaf taxonomy data; ADR-006 one schools profile per leaf). The
 * institution create writes the validated level into schools.level of the new
 * leaf; an omitted level stays null (fail closed); an out-of-vocabulary level
 * is a 400 before the service runs.
 */
import { BrightPathValidationPipe } from '../common/validation/brightpath-validation.pipe';
import { InstitutionModelCreateInstitutionDto } from './dto/organization-institutions.dto';
import {
  ALL_SETUP_OPERATIONS,
  OWNER_TENANT_WIDE,
  activationSource,
  actor,
  buildServices,
  createDto,
} from './organization-institutions-spec-fixture';

const admitted = activationSource([
  ...ALL_SETUP_OPERATIONS,
  'institution_model.tier.university',
]);

const pipe = new BrightPathValidationPipe();
const body = (metatype: new () => object) => ({
  type: 'body' as const,
  metatype,
  data: '',
});

describe('BP-INSTITUTION-MODEL-SEMANTICS-001 institution create writes schools.level', () => {
  it('BP-INSTITUTION-MODEL-SEMANTICS-001 the created school leaf carries the validated level', async () => {
    const s = buildServices(OWNER_TENANT_WIDE, admitted);
    const out = await s.institutions.create(
      actor,
      createDto({ institution_level: 'university' }),
      'lvl-1',
    );
    const profile = s.tables.schools.find(
      (r) => r.organization_id === out.organization_id,
    );
    expect(profile).toMatchObject({ level: 'university' });
  });

  it('BP-INSTITUTION-MODEL-SEMANTICS-001 an omitted level is written as null and the prior digest still replays', async () => {
    const s = buildServices(OWNER_TENANT_WIDE, admitted);
    const first = await s.institutions.create(actor, createDto(), 'lvl-2');
    expect(s.tables.schools[0].level).toBeNull();
    const again = await s.institutions.create(actor, createDto(), 'lvl-2');
    expect(again.organization_id).toBe(first.organization_id);
    await expect(
      s.institutions.create(
        actor,
        createDto({ institution_level: 'primary' }),
        'lvl-2',
      ),
    ).rejects.toMatchObject({ status: 409 });
  });

  it('BP-INSTITUTION-MODEL-SEMANTICS-001 an out-of-vocabulary level is rejected 400', async () => {
    for (const level of ['k12', 'PRIMARY', 'pre_primary', '']) {
      await expect(
        pipe.transform(
          createDto({ institution_level: level as never }),
          body(InstitutionModelCreateInstitutionDto),
        ),
      ).rejects.toMatchObject({
        status: 400,
        code: 'VALIDATION.FIELD_INVALID',
      });
    }
    await expect(
      pipe.transform(
        createDto({ institution_level: 'junior-secondary' }),
        body(InstitutionModelCreateInstitutionDto),
      ),
    ).resolves.toBeInstanceOf(InstitutionModelCreateInstitutionDto);
  });
});
