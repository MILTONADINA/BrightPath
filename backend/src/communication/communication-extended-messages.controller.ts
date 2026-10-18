import {
  Controller,
  Get,
  Post,
  Body,
  Req,
  UseGuards,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiResponse,
  ApiParam,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { Request } from 'express';
import { CommunicationExtendedMessagesService } from './communication-extended-messages.service';
import { CommunicationStudentThreadService } from './communication-student-thread.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { commTenantOrThrow, COMM_SENDER_ROLES } from './comm-admin.access';
import {
  BroadcastMessageDto,
  ParentToSchoolMessageDto,
} from './dto/comm-extended-messages.dto';
import {
  CommSendPermission,
  CommSendPermissionGuard,
} from './comm-send-permission.guard';
import { requireActorId } from '../common/require-actor-id';

type RoleScopedRequest = Request & {
  userRoles?: string[];
  authorizedRoles?: string[];
};

const routeRoles = (req: Request): string[] => {
  const scoped = req as RoleScopedRequest;
  return scoped.authorizedRoles ?? scoped.userRoles ?? [];
};

@ApiTags('Communication')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('communication/messages')
@UseGuards(SupabaseGuard, RolesGuard)
export class CommunicationExtendedMessagesController {
  constructor(
    private readonly service: CommunicationExtendedMessagesService,
    private readonly studentThread: CommunicationStudentThreadService,
  ) {}

  @Get('student/:studentId')
  @Roles(
    UserRole.PARENT,
    UserRole.STUDENT,
    UserRole.ADMIN,
    UserRole.PRINCIPAL,
    UserRole.TEACHER,
    UserRole.HOD,
  )
  @ApiOperation({
    summary: 'Parent↔school communication thread about a child',
  })
  @ApiParam({ name: 'studentId', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Communication messages' })
  studentMessages(
    @Param('studentId', ParseUUIDPipe) studentId: string,
    @Req() req: Request,
  ) {
    const tenantId = commTenantOrThrow(req);
    const userId = requireActorId(req.user?.sub);
    const roles = routeRoles(req);
    return this.studentThread.studentThread(tenantId, userId, studentId, roles);
  }

  @Post('broadcast')
  @UseGuards(CommSendPermissionGuard)
  @CommSendPermission({ kind: 'broadcast', channel: 'in_app' })
  @Roles(...COMM_SENDER_ROLES)
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Broadcast a message to an audience' })
  @ApiResponse({ status: 201, description: 'Broadcast dispatched' })
  broadcast(@Body() dto: BroadcastMessageDto, @Req() req: Request) {
    const tenantId = commTenantOrThrow(req);
    const senderId = requireActorId(req.user?.sub);
    const roles = routeRoles(req);
    return this.service.broadcast(tenantId, senderId, dto, roles);
  }

  @Post('parent-to-school')
  @UseGuards(CommSendPermissionGuard)
  @CommSendPermission({ kind: 'send', channel: 'in_app' })
  @Roles(UserRole.PARENT)
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: 'Parent sends a message to the school about a child',
  })
  @ApiResponse({
    status: 201,
    description: 'Message delivered to school staff',
  })
  parentToSchool(@Body() dto: ParentToSchoolMessageDto, @Req() req: Request) {
    const tenantId = commTenantOrThrow(req);
    const parentId = requireActorId(req.user?.sub);
    const roles = routeRoles(req);
    return this.service.parentToSchool(tenantId, parentId, dto, roles);
  }

  @Post(':id/archive')
  @Roles(
    UserRole.ADMIN,
    UserRole.PRINCIPAL,
    UserRole.TEACHER,
    UserRole.PARENT,
    UserRole.STUDENT,
    UserRole.HOD,
  )
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Archive a message for the current recipient' })
  archive(@Param('id', ParseUUIDPipe) id: string, @Req() req: Request) {
    return this.service.archiveMessage(
      commTenantOrThrow(req),
      requireActorId(req.user?.sub),
      id,
    );
  }
}
