import { ApiProperty } from '@nestjs/swagger';
import { PageMetaDto } from '../../attendance/dto/attendance-configured-session.dto';
import { WorkflowAdmissionViewDto } from './workflow-outcome-admission.dto';

/**
 * Response shape of `GET /workflow-contract/admissions` (INV-CONTRACT-023):
 * `WorkflowAdmissionPage` (workflow-admission-read.helper.ts). The meta block
 * is the already published `{ limit, hasMore, nextCursor }` page meta.
 */
export class WorkflowAdmissionPageView {
  @ApiProperty({ enum: ['LIVE_KEYSET'] }) pagination!: 'LIVE_KEYSET';
  @ApiProperty({ type: [WorkflowAdmissionViewDto] })
  data!: WorkflowAdmissionViewDto[];
  @ApiProperty({ type: PageMetaDto }) meta!: PageMetaDto;
}
