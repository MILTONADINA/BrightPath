import type {
  ApiOperationOptions,
  ApiResponseNoStatusOptions,
  ApiResponseOptions,
} from '@nestjs/swagger';
import { AlumniEventModelAccommodationBasisResponseDto } from './dto/alumni-event-command-response.dto';
import { AlumniEventModelCheckInResponseDto } from './dto/alumni-event-model-response.dto';

/** Swagger argument objects of the controller routes, kept out of the capped file. */

export const CHECK_IN_OPERATION: ApiOperationOptions = {
  summary: 'Record check-in evidence for the exact published version',
};

export const CHECK_IN_RESPONSE: ApiResponseOptions = {
  status: 201,
  type: AlumniEventModelCheckInResponseDto,
  description: 'Created',
};

export const CORRECT_OPERATION: ApiOperationOptions = {
  summary: 'Append a correction; the original evidence is retained',
};

export const DECIDE_OPERATION: ApiOperationOptions = {
  summary: 'Reasoned, versioned attendance decision from evidence (CAS)',
};

export const OPERATIONS_VIEW_OPERATION: ApiOperationOptions = {
  summary: 'Minimum registration/accommodation projection for operators',
};

export const ACCOMMODATION_OPERATION: ApiOperationOptions = {
  summary:
    'Record an operational adjustment; the basis goes to the restricted partition',
};

export const BASIS_OPERATION: ApiOperationOptions = {
  summary: 'Read the protected basis (restricted capability; audited per read)',
};

export const BASIS_RESPONSE: ApiResponseOptions = {
  status: 200,
  type: AlumniEventModelAccommodationBasisResponseDto,
  description: 'OK',
};

export const CHECK_IN_CONFLICT: ApiResponseNoStatusOptions = {
  description: 'Wrong event version or evidence already recorded',
};

export const BASIS_NOT_FOUND: ApiResponseNoStatusOptions = {
  description: 'Not found, or the restricted capability is absent',
};
