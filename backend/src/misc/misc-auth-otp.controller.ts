import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { SkipRoles } from '../auth/skip-roles.decorator';
import { MiscAuthOtpService } from './misc-auth-otp.service';
import { MarkPhoneVerifiedDto } from './dto/misc-misc.dto';

@ApiTags('Auth OTP')
@ApiBearerAuth('supabase-jwt')
@Controller('auth/otp')
@UseGuards(SupabaseGuard, RolesGuard)
@SkipRoles()
export class MiscAuthOtpController {
  constructor(private readonly service: MiscAuthOtpService) {}

  @Post('mark-phone-verified')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Mark a user phone as verified after OTP success' })
  markPhoneVerified(@Body() dto: MarkPhoneVerifiedDto) {
    return this.service.markPhoneVerified(dto.userId, dto.phone);
  }

  @Get('phone-verified/:userId')
  @ApiOperation({ summary: 'Check whether a user phone is verified' })
  @ApiParam({ name: 'userId', format: 'uuid' })
  isPhoneVerified(@Param('userId', ParseUUIDPipe) userId: string) {
    return this.service.isPhoneVerified(userId);
  }
}
