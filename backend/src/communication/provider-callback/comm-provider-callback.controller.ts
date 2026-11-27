import {
  Body,
  Controller,
  HttpCode,
  Param,
  Post,
  Req,
  type RawBodyRequest,
} from '@nestjs/common';
import {
  ApiConflictResponse,
  ApiExcludeController,
  ApiHeader,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import type { Request } from 'express';
import {
  CommProviderCallbackBodyDto,
  CommProviderCallbackParamsDto,
  CommProviderCallbackResponseDto,
} from '../dto/comm-provider-callback.dto';
import { CommProviderCallbackService } from './comm-provider-callback.service';
import { SANDBOX_SIGNATURE_HEADER } from './comm-provider-status-verifier';

/**
 * features/feature-09 FR-013: POST /internal/communication/provider-callback/{provider}.
 * Provider signature, account provenance and replay protection are the only
 * authorization (API Requirements); there is no user session. The signature is
 * checked over the exact raw request bytes, so the application must be created with
 * rawBody enabled; without it every callback is refused. Excluded from the public
 * OpenAPI surface (and so from the generated portal and Dart clients): no client
 * surface may call it.
 */
@ApiExcludeController()
@ApiTags('Communication internal')
@ApiUnauthorizedResponse({ description: 'COMM_PROVIDER_CALLBACK_UNVERIFIED' })
@ApiConflictResponse({ description: 'COMM_PROVIDER_STATUS_CONFLICT; retry' })
@Controller('internal/communication/provider-callback')
export class CommProviderCallbackController {
  constructor(private readonly callbacks: CommProviderCallbackService) {}

  @Post(':provider')
  @HttpCode(200)
  @ApiOperation({ summary: 'Receive one authenticated provider status' })
  @ApiHeader({ name: SANDBOX_SIGNATURE_HEADER, required: true })
  @ApiOkResponse({ type: CommProviderCallbackResponseDto })
  receive(
    @Param() params: CommProviderCallbackParamsDto,
    @Body() body: CommProviderCallbackBodyDto,
    @Req() req: RawBodyRequest<Request>,
  ): Promise<CommProviderCallbackResponseDto> {
    return this.callbacks.receive(
      params.provider,
      req.rawBody,
      req.headers,
      body,
    );
  }
}
