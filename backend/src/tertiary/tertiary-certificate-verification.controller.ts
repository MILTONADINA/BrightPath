import { Controller, Get, Param, Query } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { Public } from '../auth/public.decorator';
import { TertiaryCertificateVerificationQueryDto } from './dto/tertiary-graduation.dto';
import { TertiaryCertificateVerificationService } from './tertiary-certificate-verification.service';
import { TertiaryCertificateVerificationView } from './dto/tertiary-admission-response.dto';

/**
 * Public-minimum certificate verification. Unauthenticated by design: it
 * returns the verdict, the issuer reference, the award date and the award
 * version only, with the same body shape for known and unknown hashes. 30
 * requests per minute per address (provisional, LB-34).
 */
@ApiTags('Tertiary')
@Controller('tertiary/certificates')
@Public()
export class TertiaryCertificateVerificationController {
  constructor(
    private readonly verification: TertiaryCertificateVerificationService,
  ) {}

  @Get(':hash/verification')
  @Throttle({ long: { ttl: 60000, limit: 30 } })
  @ApiOperation({
    summary: 'Verify a certificate by content hash (public minimum)',
  })
  @ApiOkResponse({
    type: TertiaryCertificateVerificationView,
    description:
      'valid | superseded | revoked | issuer_revoked | invalid | unavailable | not_found',
  })
  verify(
    @Param('hash') hash: string,
    @Query() query: TertiaryCertificateVerificationQueryDto,
  ) {
    return this.verification.verify(
      query.tenant_id,
      query.organization_id,
      hash,
    );
  }
}
