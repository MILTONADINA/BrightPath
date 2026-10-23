import { applyDecorators, HttpCode } from '@nestjs/common';
import { ApiOkResponse } from '@nestjs/swagger';
import { TransportReorderResultDto } from './dto/transport-delete-response.dto';
import { TransportConflictResponse } from './transport-conflict-response.swagger';

/** 200 with the `{ count }` of stops now holding the requested order, 409 when an order is taken. */
export function TransportReorderResponse(): MethodDecorator {
  return applyDecorators(
    HttpCode(200),
    ApiOkResponse({
      description: 'Stops reordered',
      type: TransportReorderResultDto,
    }),
    TransportConflictResponse('stopOrderTaken'),
  );
}
