import { ApiProperty } from '@nestjs/swagger';
import {
  ArrayMaxSize,
  IsArray,
  IsInt,
  IsNotEmpty,
  IsObject,
  IsString,
  Max,
  MaxLength,
  Min,
  registerDecorator,
} from 'class-validator';

/** Largest step index/count accepted; keeps values inside the Int column. */
export const ONBOARDING_MAX_STEP = 1000;
/** Matches `onboarding_state.persona VARCHAR(50)`. */
export const ONBOARDING_PERSONA_MAX = 50;
const ONBOARDING_MAX_STEP_LIST = 200;
const ONBOARDING_METADATA_MAX_BYTES = 8192;

/** Rejects a JSON value whose serialised size exceeds `maxBytes`. */
function MaxJsonBytes(maxBytes: number) {
  return (target: object, propertyKey: string) =>
    registerDecorator({
      name: 'maxJsonBytes',
      target: target.constructor,
      propertyName: propertyKey,
      constraints: [maxBytes],
      options: { message: `${propertyKey} must be at most ${maxBytes} bytes` },
      validator: {
        validate: (value: unknown) => {
          try {
            return Buffer.byteLength(JSON.stringify(value)) <= maxBytes;
          } catch {
            return false;
          }
        },
      },
    });
}

export class CreateOnboardingStateDto {
  @ApiProperty({
    description: 'User persona (e.g. admin, teacher, parent)',
    maxLength: ONBOARDING_PERSONA_MAX,
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(ONBOARDING_PERSONA_MAX)
  persona!: string;

  @ApiProperty({
    description: 'Current step index',
    type: 'integer',
    minimum: 0,
    maximum: ONBOARDING_MAX_STEP,
  })
  @IsInt()
  @Min(0)
  @Max(ONBOARDING_MAX_STEP)
  current_step!: number;

  @ApiProperty({
    description: 'Total number of steps',
    type: 'integer',
    minimum: 1,
    maximum: ONBOARDING_MAX_STEP,
  })
  @IsInt()
  @Min(1)
  @Max(ONBOARDING_MAX_STEP)
  total_steps!: number;

  @ApiProperty({
    description: 'Indices of completed steps',
    type: [Number],
    maxItems: ONBOARDING_MAX_STEP_LIST,
  })
  @IsArray()
  @ArrayMaxSize(ONBOARDING_MAX_STEP_LIST)
  @IsInt({ each: true })
  @Min(0, { each: true })
  @Max(ONBOARDING_MAX_STEP, { each: true })
  completed_steps!: number[];

  @ApiProperty({
    description: 'Indices of skipped steps',
    type: [Number],
    maxItems: ONBOARDING_MAX_STEP_LIST,
  })
  @IsArray()
  @ArrayMaxSize(ONBOARDING_MAX_STEP_LIST)
  @IsInt({ each: true })
  @Min(0, { each: true })
  @Max(ONBOARDING_MAX_STEP, { each: true })
  skipped_steps!: number[];

  @ApiProperty({
    description:
      'Client correlation ID; a repeat of the stored value is an idempotent replay',
    maxLength: 255,
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  correlation_id!: string;

  @ApiProperty({
    description: `Additional metadata (at most ${ONBOARDING_METADATA_MAX_BYTES} bytes as JSON)`,
    type: 'object',
    additionalProperties: true,
  })
  @IsObject()
  @MaxJsonBytes(ONBOARDING_METADATA_MAX_BYTES)
  metadata!: Record<string, unknown>;
}
