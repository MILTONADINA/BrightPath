import { ApiProperty } from '@nestjs/swagger';
import { IsUUID } from 'class-validator';

export const LIBRARY_COPY_CONDITIONS = [
  'new',
  'good',
  'fair',
  'poor',
  'damaged',
] as const;
export const LIBRARY_LOSS_KINDS = ['LOST', 'DAMAGED'] as const;
export const LIBRARY_BORROWER_TYPES = ['student', 'staff'] as const;

export const CALENDAR_DAY = /^\d{4}-\d{2}-\d{2}$/;
export const LANGUAGE_TAG = /^[A-Za-z]{2,3}(-[A-Za-z0-9]{2,8})*$/;

export abstract class LibraryIntentDto {
  @ApiProperty({
    description:
      'Client-minted idempotency intent; a retry returns the first effect',
    format: 'uuid',
  })
  @IsUUID()
  intent_id!: string;
}
