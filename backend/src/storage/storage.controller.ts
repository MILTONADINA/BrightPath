import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { StorageService } from './storage.service';
import { CreateSignedUrlDto } from './dto/create-signed-url.dto';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';

const SIGN_ROLES = [
  UserRole.ADMIN,
  UserRole.SCHOOL_ADMIN,
  UserRole.PRINCIPAL,
  UserRole.OWNER,
  UserRole.HOD,
  UserRole.TEACHER,
] as const;

/** Signed download URLs for tenant-entitled storage objects. */
@ApiTags('Storage')
@ApiBearerAuth('supabase-jwt')
@Controller('storage')
@UseGuards(SupabaseGuard, RolesGuard)
export class StorageController {
  constructor(private readonly service: StorageService) {}

  @Post('signed-url')
  @HttpCode(HttpStatus.OK)
  @Roles(...SIGN_ROLES)
  @ApiOperation({
    summary: 'Mint a short-lived signed download URL for a tenant object',
  })
  @ApiResponse({ status: 200, description: 'Signed URL generated' })
  @ApiResponse({ status: 400, description: 'Unsupported storage bucket' })
  @ApiResponse({ status: 404, description: 'Resource not found for path' })
  @ApiResponse({ status: 503, description: 'Storage could not sign the URL' })
  createSignedUrl(
    @Body() dto: CreateSignedUrlDto,
    @Req() req: AuthenticatedRequest,
  ): Promise<{ signedUrl: string }> {
    return this.service.createSignedUrl(req.user.sub, dto);
  }
}
