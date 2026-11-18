import { Module } from '@nestjs/common';
import {
  ADMISSIONS_CAPABILITY_GRANTS,
  AdmissionsSchoolScope,
  NoAdmissionsCapabilityGrants,
} from './admissions-school-scope.helper';

/**
 * Binds the admissions capability grant source. It is the deny-all default until
 * OWNER-GRANT-001 is decided and a reviewed grant source replaces the provider.
 */
@Module({
  providers: [
    AdmissionsSchoolScope,
    {
      provide: ADMISSIONS_CAPABILITY_GRANTS,
      useClass: NoAdmissionsCapabilityGrants,
    },
  ],
  exports: [AdmissionsSchoolScope],
})
export class AdmissionsCapabilityGrantsModule {}
