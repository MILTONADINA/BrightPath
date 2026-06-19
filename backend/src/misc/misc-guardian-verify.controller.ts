import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { CurrentUser } from '../auth/current-user.decorator';
import { MiscGuardianVerifyService } from './misc-guardian-verify.service';
import {
  CreateParentVerificationDto,
  SendOtpDto,
  ValidateOtpDto,
} from './dto/misc-guardian-verify.dto';

@ApiTags('Guardians')
@ApiBearerAuth('supabase-jwt')
@Controller('guardians/verify')
@UseGuards(SupabaseGuard, RolesGuard)
export class MiscGuardianVerifyController {
  constructor(private readonly service: MiscGuardianVerifyService) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @Roles(
    UserRole.ADMIN,
    UserRole.PRINCIPAL,
    UserRole.TEACHER,
    UserRole.CLASS_TEACHER,
  )
  @ApiOperation({ summary: 'Create a guardian<->student verification record' })
  create(
    @Body() dto: CreateParentVerificationDto,
    @CurrentUser() user: { sub: string },
  ) {
    return this.service.createVerification(user.sub, dto);
  }

  @Post('otp')
  @HttpCode(HttpStatus.OK)
  @Roles(
    UserRole.ADMIN,
    UserRole.PRINCIPAL,
    UserRole.TEACHER,
    UserRole.CLASS_TEACHER,
  )
  @ApiOperation({ summary: 'Generate an OTP for a guardian verification' })
  sendOtp(@Body() dto: SendOtpDto, @CurrentUser() user: { sub: string }) {
    return this.service.sendOtp(user.sub, dto);
  }

  @Post('otp/validate')
  @HttpCode(HttpStatus.OK)
  @Roles(
    UserRole.ADMIN,
    UserRole.PRINCIPAL,
    UserRole.TEACHER,
    UserRole.CLASS_TEACHER,
  )
  @ApiOperation({ summary: 'Validate a guardian verification OTP' })
  validateOtp(
    @Body() dto: ValidateOtpDto,
    @CurrentUser() user: { sub: string },
  ) {
    return this.service.validateOtp(user.sub, dto);
  }
}
