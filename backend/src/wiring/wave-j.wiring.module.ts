import { Module, type OnModuleInit } from '@nestjs/common';
import { AdmissionsPolicyPublicationModule } from '../admissions/admissions-policy-publication.module';
import { AdmissionsPublicationHttpModule } from '../admissions-publication-http/admissions-publication-http.module';
import { ApproverGrantsModule } from '../approver-grants/approver-grants.module';
import { composeWaveJGrantMetadata } from './wave-j.grant-metadata';

/**
 * Wiring wave j (J118, J119, J120): the admissions policy publishers and their
 * school set-up routes joined to the application. It admits nothing.
 */
@Module({
  imports: [
    ApproverGrantsModule,
    AdmissionsPolicyPublicationModule,
    AdmissionsPublicationHttpModule,
  ],
  exports: [AdmissionsPolicyPublicationModule],
})
export class WaveJWiringModule implements OnModuleInit {
  onModuleInit(): void {
    composeWaveJGrantMetadata();
  }
}
