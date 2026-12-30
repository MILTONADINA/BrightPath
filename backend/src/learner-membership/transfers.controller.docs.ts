import { applyDecorators } from '@nestjs/common';
import {
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
} from '@nestjs/swagger';
import {
  LearnerMembershipHandoverResultDto,
  LearnerMembershipTransferAdmitResultDto,
  LearnerMembershipTransferDetailDto,
  LearnerMembershipTransferPageDto,
  LearnerMembershipTransferSagaDto,
} from './dto/learner-membership-transfer.dto';
import { ApiLearnerMembershipController } from './learner-membership-route.helper';

/**
 * Swagger-only decorators of `TransfersController`, composed per route.
 * `applyDecorators` applies its list first to last, while stacked decorators
 * apply bottom-up, so each list is the former stack reversed: the Swagger
 * metadata (and so the OpenAPI document) is built in the same order. Routes,
 * operation guards and record-boundary gates stay on the controller.
 */
const idParam = () => ApiParam({ name: 'id', format: 'uuid' });

export const TransfersControllerDocs = () =>
  applyDecorators(
    ApiConflictResponse({
      description:
        'TRANSFER.STAGE.NOT_ALLOWED, PROGRESSION.TRANSITION.CONFLICT or an idempotency conflict',
    }),
    ApiLearnerMembershipController(),
  );

export const ApiOpenCreated = () =>
  applyDecorators(
    ApiCreatedResponse({
      type: LearnerMembershipTransferSagaDto,
      description: 'The saga in state requested',
    }),
    ApiOperation({
      summary: 'Open an external transfer request (a request grants no access)',
    }),
  );

export const ApiSourceDecisionCreated = () =>
  applyDecorators(
    ApiCreatedResponse({
      type: LearnerMembershipTransferSagaDto,
      description: 'The saga after the stage',
    }),
    idParam(),
    ApiOperation({ summary: 'Record the source-side decision stage' }),
  );

export const ApiDestinationDecisionCreated = () =>
  applyDecorators(
    ApiCreatedResponse({
      type: LearnerMembershipTransferSagaDto,
      description: 'The saga after the stage',
    }),
    idParam(),
    ApiOperation({ summary: 'Record the destination-side decision stage' }),
  );

export const ApiHandoverCreated = () =>
  applyDecorators(
    ApiCreatedResponse({
      type: LearnerMembershipTransferSagaDto,
      description: 'completed is true only after destination enrolment',
    }),
    idParam(),
    ApiOperation({
      summary:
        'Record effective handover, source closure, or the destination enrolment outcome',
    }),
  );

export const ApiAdmitCreated = () =>
  applyDecorators(
    ApiCreatedResponse({
      type: LearnerMembershipTransferAdmitResultDto,
      description: 'The saga and the staged record state',
    }),
    idParam(),
    ApiOperation({
      summary:
        'Stage a minimum external record; a possible duplicate opens reconciliation',
    }),
  );

export const ApiExportCreated = () =>
  applyDecorators(
    ApiCreatedResponse({
      type: LearnerMembershipHandoverResultDto,
      description: 'Packet values (returned once) and the saga',
    }),
    idParam(),
    ApiOperation({
      summary:
        'Issue the minimum approved handover packet to the confirmed destination',
    }),
  );

export const ApiCompensateCreated = () =>
  applyDecorators(
    ApiCreatedResponse({
      type: LearnerMembershipTransferSagaDto,
      description: 'The saga in state compensated',
    }),
    idParam(),
    ApiOperation({
      summary: 'Append a compensation; source history is never erased',
    }),
  );

export const ApiListOk = () =>
  applyDecorators(
    ApiOkResponse({
      type: LearnerMembershipTransferPageDto,
      description: 'data, next_cursor and complete',
    }),
    ApiOperation({
      summary:
        'Keyset page of transfer sagas at the caller leaf (limit <= 100)',
    }),
  );

export const ApiGetOk = () =>
  applyDecorators(
    ApiOkResponse({
      type: LearnerMembershipTransferDetailDto,
      description: 'Saga state and stage history',
    }),
    idParam(),
    ApiOperation({
      summary:
        'One saga with its stages (no learner profile, no staged packet)',
    }),
  );
