/**
 * STRUCT-SUBJ wiring: the subject catalogue is registered in the billing module.
 * Its approver family is not in the school-named approver list, so its port
 * stays on the refusing default.
 */
import { PERSON, TENANT } from '../approver-grants/approver-grants.spec-helper';
import {
  compileWiring,
  releaseRefusals,
} from '../institution-rules/wave-wiring.spec-helper';
import { BillingModule } from './billing.module';
import { SubjectCatalogueController } from './subject-catalogue.controller';
import {
  NoSubjectCatalogueApprovers,
  SUBJECT_CATALOGUE_APPROVERS,
} from './subject-catalogue.ports';

describe('STRUCT-SUBJ billing wiring', () => {
  it('registers the subject-catalogue controller and every route refuses in a release runtime', async () => {
    const { resolve, app } = await compileWiring(BillingModule, {});
    await expect(
      resolve(SubjectCatalogueController, {
        sub: PERSON,
        tenant_id: TENANT,
      }),
    ).resolves.toBeInstanceOf(SubjectCatalogueController);
    expect(releaseRefusals(SubjectCatalogueController)).toEqual({
      draft: 503,
      publish: 503,
      list: 503,
    });
    await app.close();
  });

  it('keeps the approver port refusing until its family exists', async () => {
    const { resolve, app } = await compileWiring(BillingModule, {});
    await expect(resolve(SUBJECT_CATALOGUE_APPROVERS)).resolves.toBeInstanceOf(
      NoSubjectCatalogueApprovers,
    );
    await app.close();
  });
});
