import { Module, type OnModuleInit } from '@nestjs/common';
import { AdmissionsPolicyPublicationModule } from '../admissions/admissions-policy-publication.module';
import { ApproverGrantsModule } from '../approver-grants/approver-grants.module';
import { composeWaveJGrantMetadata } from './wave-j.grant-metadata';

/**
 * Wiring wave j (J118, J119, J120): the admissions policy publishers joined to
 * the application. It adds no HTTP route and admits nothing.
 */
@Module({
  imports: [ApproverGrantsModule, AdmissionsPolicyPublicationModule],
  exports: [AdmissionsPolicyPublicationModule],
})
export class WaveJWiringModule implements OnModuleInit {
  onModuleInit(): void {
    composeWaveJGrantMetadata();
  }
}
