import type {
  ApiOperationOptions,
  ApiResponseNoStatusOptions,
  ApiResponseOptions,
} from '@nestjs/swagger';
import { AlumniEventModelReservationReceiptResponseDto } from './dto/alumni-event-command-response.dto';

/** Swagger argument objects of the controller routes, kept out of the capped file. */

export const REQUEST_OPERATION: ApiOperationOptions = {
  summary:
    'Request a place (and individual guests); a replay returns the original receipt',
};

export const REQUEST_RESPONSE: ApiResponseOptions = {
  status: 201,
  type: AlumniEventModelReservationReceiptResponseDto,
  description: 'Created',
};

export const CANCEL_OPERATION: ApiOperationOptions = {
  summary: 'Cancel by appending a transition (history kept)',
};

export const CANCEL_GUEST_OPERATION: ApiOperationOptions = {
  summary: 'Cancel one guest; releases exactly one capacity unit',
};

export const LIST_OPERATION: ApiOperationOptions = {
  summary: 'Keyset page of reservations with individual guests (limit <= 100)',
};

export const TRANSITIONS_OPERATION: ApiOperationOptions = {
  summary: 'Append-only transition history of one reservation',
};

export const REQUEST_CONFLICT: ApiResponseNoStatusOptions = {
  description: 'Duplicate active reservation or reused intent',
};

export const REQUEST_UNPROCESSABLE: ApiResponseNoStatusOptions = {
  description: 'Audience, window, capacity, policy or guest refusal',
};
