import {
  Body,
  Controller,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  UseGuards,
} from '@nestjs/common';
import {
  ApiExcludeController,
  ApiOkResponse,
  ApiOperation,
} from '@nestjs/swagger';
import { Public } from '../../auth/public.decorator';
import { AllowWithoutMfa } from '../../auth/allow-without-mfa.decorator';
import { ServiceRoleBearerGuard } from '../../common/guards/service-role-bearer.guard';
import {
  DurableProcessScanResultDto,
  DurableProcessScanResultResponseDto,
} from '../dto/durable-process-file-scan.dto';
import { FileScanResultService } from './file-scan-result.service';

/**
 * FR-012 machine route. Service-role bearer ONLY; excluded from the OpenAPI
 * document so it never reaches the TypeScript or Dart client projections.
 * `@Public` only skips user-JWT intake; ServiceRoleBearerGuard still gates it.
 */
@ApiExcludeController()
@Controller('internal/files')
@UseGuards(ServiceRoleBearerGuard)
export class FileScanResultController {
  constructor(private readonly scans: FileScanResultService) {}

  @Post(':id/scan-result')
  @HttpCode(200)
  @Public()
  @AllowWithoutMfa()
  @ApiOperation({
    summary: 'Record one scanner result for a quarantined object',
  })
  @ApiOkResponse({ type: DurableProcessScanResultResponseDto })
  record(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: DurableProcessScanResultDto,
  ): Promise<DurableProcessScanResultResponseDto> {
    return this.scans.record(id, dto);
  }
}
