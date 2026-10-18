import { ApiOkResponse } from '@nestjs/swagger';
import { TransportReorderResultDto } from './dto/transport-delete-response.dto';

/** 200 with the `{ count }` of stops now holding the requested order. */
export function TransportReorderResponse(): MethodDecorator {
  return ApiOkResponse({
    description: 'Stops reordered',
    type: TransportReorderResultDto,
  });
}
