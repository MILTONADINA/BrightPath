import type { ApiResponseOptions } from '@nestjs/swagger';
import {
  AlumniServiceContributionAcceptedResponseDto,
  AlumniServiceContributionScheduledResponseDto,
} from './dto/alumni-contribution-response.dto';

/** Swagger argument objects of AlumniServiceContributionsController, kept out of the capped file. */

export const ACCEPT_RESPONSE: ApiResponseOptions = {
  status: 200,
  type: AlumniServiceContributionAcceptedResponseDto,
  description: 'Acceptance recorded; offer remains not yet scheduled',
};

export const SCHEDULE_RESPONSE: ApiResponseOptions = {
  status: 200,
  type: AlumniServiceContributionScheduledResponseDto,
  description: 'Scheduled',
};
