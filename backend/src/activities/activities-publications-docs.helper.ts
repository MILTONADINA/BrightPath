import { applyDecorators } from '@nestjs/common';
import { ApiResponse } from '@nestjs/swagger';
import {
  ActivityMediaPublicationViewDto,
  ActivityMediaWithdrawalViewDto,
  ActivityRecognitionPublicationViewDto,
  ActivityRecognitionWithdrawalViewDto,
} from './dto/activity-records-response.dto';

/**
 * Typed 201 responses of the publish and withdraw routes of
 * ActivitiesPublicationsController (INV-CONTRACT-023), kept here so that
 * controller stays under its 150-line cap.
 */
export function ApiRecognitionPublishedCreated() {
  return applyDecorators(
    ApiResponse({
      status: 201,
      type: ActivityRecognitionPublicationViewDto,
      description: 'Recognition published',
    }),
  );
}

export function ApiMediaPublishedCreated() {
  return applyDecorators(
    ApiResponse({
      status: 201,
      type: ActivityMediaPublicationViewDto,
      description: 'Media published',
    }),
  );
}

export function ApiRecognitionWithdrawnCreated() {
  return applyDecorators(
    ApiResponse({
      status: 201,
      type: ActivityRecognitionWithdrawalViewDto,
      description: 'Recognition withdrawn',
    }),
  );
}

export function ApiMediaWithdrawnCreated() {
  return applyDecorators(
    ApiResponse({
      status: 201,
      type: ActivityMediaWithdrawalViewDto,
      description: 'Media publication withdrawn',
    }),
  );
}
