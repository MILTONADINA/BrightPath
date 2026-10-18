import {
  Controller,
  Post,
  Body,
  Param,
  Req,
  HttpCode,
  UseGuards,
  ParseUUIDPipe,
} from '@nestjs/common';
import { Request } from 'express';
import {
  ApiTags,
  ApiOperation,
  ApiParam,
  ApiBearerAuth,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { SecurityVisitorsWriteService } from './security-visitors-write.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { CheckInVisitorDto } from './dto/security-extras.dto';
import { requireActorId } from '../common/require-actor-id';

const sub = (req: Request) =>
  requireActorId((req.user as { sub?: string })?.sub);
const GUARDS = [
  UserRole.ADMIN,
  UserRole.PRINCIPAL,
  UserRole.OWNER,
  UserRole.SECURITY,
];

/**
 * Visitor check-in / check-out writes. Reads live on SecurityOnpremController
 * (@Get('visitors'), @Get('visitors/current')). The static `check-in` route is
 * declared before the `:visitorLogId` param route so it is not captured by the
 * UUID matcher.
 */
@ApiTags('Security')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('security')
@UseGuards(SupabaseGuard, RolesGuard)
export class SecurityVisitorsController {
  constructor(private readonly service: SecurityVisitorsWriteService) {}

  @Post('visitors/check-in')
  @HttpCode(201)
  @Roles(...GUARDS)
  @ApiOperation({ summary: 'Check in a new visitor' })
  checkIn(@Req() req: Request, @Body() dto: CheckInVisitorDto) {
    return this.service.checkIn(sub(req), dto);
  }

  @Post('visitors/:visitorLogId/check-out')
  @HttpCode(200)
  @Roles(...GUARDS)
  @ApiOperation({ summary: 'Check out an on-site visitor' })
  @ApiParam({ name: 'visitorLogId', format: 'uuid' })
  checkOut(
    @Req() req: Request,
    @Param('visitorLogId', ParseUUIDPipe) visitorLogId: string,
  ) {
    return this.service.checkOut(sub(req), visitorLogId);
  }
}
