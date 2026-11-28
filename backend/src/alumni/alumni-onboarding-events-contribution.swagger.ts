import type {
  ApiOperationOptions,
  ApiResponseNoStatusOptions,
  ApiResponseOptions,
} from '@nestjs/swagger';
import {
  AlumniOnboardBindingResultDto,
  AlumniOnboardInvitationResultDto,
} from './dto/alumni-onboarding-events-contribution.dto';
import { AlumniOnboardFieldPublicationResultDto } from './dto/alumni-onboarding-field-response.dto';

/** Swagger argument objects of the controller routes, kept out of the capped file. */

export const ISSUE_OPERATION: ApiOperationOptions = {
  summary:
    'Issue an alumni invitation to a verified destination (alumni.invite)',
};

export const ISSUE_RESPONSE: ApiResponseOptions = {
  status: 201,
  type: AlumniOnboardInvitationResultDto,
};

export const ACCEPT_OPERATION: ApiOperationOptions = {
  summary:
    'Accept an invitation through the identity ceremony and bind identity',
};

export const ACCEPT_RESPONSE: ApiResponseOptions = {
  status: 200,
  type: AlumniOnboardBindingResultDto,
};

export const PUT_FIELD_OPERATION: ApiOperationOptions = {
  summary:
    'Supply one field with its audience and purpose choices (default private)',
};

export const PUT_FIELD_RESPONSE: ApiResponseOptions = {
  status: 200,
  type: AlumniOnboardFieldPublicationResultDto,
  description: 'Choice recorded; exposure beyond PRIVATE awaits review',
};

export const NOT_FOUND: ApiResponseNoStatusOptions = {
  description: 'RELEASE.OPERATION.DISABLED or out of scope',
};
