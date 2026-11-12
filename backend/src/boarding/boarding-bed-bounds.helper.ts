import { BadRequestException } from '@nestjs/common';
import { ErrorCode } from '../common/errors/error-codes';

/**
 * US-06.2 bed identity (BP-BOARDING-PLACE-001): a bed is (room_id, bed_number),
 * unique per room. A bed number is a whole number from 1 up to and including
 * the room's `capacity`. Anything else is a typed refusal, so a placement can
 * never name a bed the room does not have.
 */
export function bedInvalid() {
  return new BadRequestException({
    code: ErrorCode.BOARDING_BED_INVALID,
    message: 'Bed is not a bed of this room',
  });
}

export function assertBedInRoom(
  bedNumber: string,
  capacity: number | null | undefined,
): void {
  if (!/^[1-9]\d*$/.test(bedNumber)) throw bedInvalid();
  const bed = Number(bedNumber);
  if (!Number.isSafeInteger(bed) || bed < 1 || bed > (capacity ?? 0)) {
    throw bedInvalid();
  }
}
