import {
  Body,
  Controller,
  Get,
  Header,
  Param,
  ParseUUIDPipe,
  Put,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { SupabaseGuard } from '../auth/supabase.guard';
import { type RoleScopedRequest, RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { LMS_ASSIGNMENT_AUTHOR_ROLES } from '../lms/lms-access-roles';
import { LmsQuizKeysService } from './lms-quiz-keys.service';
import {
  LmsQuizKeyReadQueryDto,
  LmsQuizKeyWriteDto,
} from './dto/lms-quiz-model.dto';
import {
  LmsQuizKeyReadViewDto,
  LmsQuizKeyWriteAckDto,
} from './dto/lms-quiz-keys-pages-response.dto';

/**
 * BPB-LMS-QUIZ-MODEL protected key partition (FR-004). Route admission only;
 * the examiner capability (deny-by-default) decides in the service, every
 * access is audited and responses are never cached.
 */
@ApiTags('LMS Quizzes')
@ApiBearerAuth('supabase-jwt')
@Controller('lms/quizzes/:id/keys')
@UseGuards(SupabaseGuard, RolesGuard)
@Roles(...LMS_ASSIGNMENT_AUTHOR_ROLES)
export class LmsQuizKeysController {
  constructor(private readonly keys: LmsQuizKeysService) {}

  @Put(':questionId')
  @Throttle({ long: { limit: 60, ttl: 60000 } })
  @Header('Cache-Control', 'private, no-store')
  @ApiOperation({ summary: 'Write a protected answer key or rubric reference' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiParam({ name: 'questionId', format: 'uuid' })
  @ApiResponse({
    status: 200,
    type: LmsQuizKeyWriteAckDto,
    description: 'Acknowledged; the key is never echoed',
  })
  @ApiResponse({ status: 403, description: 'KEY_ACCESS_DENIED' })
  write(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('questionId', ParseUUIDPipe) questionId: string,
    @Body() dto: LmsQuizKeyWriteDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.keys.writeKey(req.user.sub, id, questionId, dto);
  }

  @Get(':questionId')
  @Throttle({ long: { limit: 30, ttl: 3600000 } })
  @Header('Cache-Control', 'private, no-store')
  @ApiOperation({
    summary: 'Read a protected key for a stated, audited purpose',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiParam({ name: 'questionId', format: 'uuid' })
  @ApiResponse({ status: 403, description: 'KEY_ACCESS_DENIED' })
  @ApiResponse({ status: 200, type: LmsQuizKeyReadViewDto, description: 'OK' })
  read(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('questionId', ParseUUIDPipe) questionId: string,
    @Query() query: LmsQuizKeyReadQueryDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.keys.readKey(req.user.sub, id, questionId, query.purpose);
  }
}
