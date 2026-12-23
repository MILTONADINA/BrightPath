import { Module } from '@nestjs/common';
import { ApproverGrantsModule } from '../approver-grants/approver-grants.module';
import { PlatformModule } from '../platform/platform.module';

/** Wave l composition root: platform catalogue and integration publications.
 * PlatformModule registers the publication service and its ports;
 * ApproverGrantsModule answers the school-named families. Registration only:
 * it admits, enables and activates nothing.
 */
@Module({
  imports: [PlatformModule, ApproverGrantsModule],
  exports: [PlatformModule, ApproverGrantsModule],
})
export class WaveLWiringModule {}
