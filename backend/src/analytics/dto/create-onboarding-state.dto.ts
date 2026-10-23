import { ApiProperty } from '@nestjs/swagger';
import {
  ArrayMaxSize,
  ArrayUnique,
  IsArray,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsObject,
  IsString,
  Max,
  MaxLength,
  Min,
  registerDecorator,
  type ValidationArguments,
} from 'class-validator';

/** Largest step index/count accepted; keeps values inside the Int column. */
export const ONBOARDING_MAX_STEP = 1000;
/** Matches `onboarding_state.persona VARCHAR(50)`. */
export const ONBOARDING_PERSONA_MAX = 50;
/** Personas the portal wizard and organization onboarding write. */
export const ONBOARDING_PERSONAS = ['school_admin', 'end_user'] as const;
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

function hasNul(value: unknown): boolean {
  if (typeof value === 'string') return value.includes('\u0000');
  if (Array.isArray(value)) return value.some(hasNul);
  if (value && typeof value === 'object') {
    return Object.entries(value).some(([k, v]) => hasNul(k) || hasNul(v));
  }
  return false;
}

/** Rejects a string or JSON value containing NUL, which PostgreSQL cannot store. */
function NoNul(target: object, propertyKey: string) {
  registerDecorator({
    name: 'noNulJson',
    target: target.constructor,
    propertyName: propertyKey,
    options: { message: `${propertyKey} must not contain NUL characters` },
    validator: {
      validate: (value: unknown) => !hasNul(value),
    },
  });
}

/** `total_steps` of the DTO under validation; undefined for any other object. */
function totalStepsOf(object: object): unknown {
  return object instanceof CreateOnboardingStateDto
    ? object.total_steps
    : undefined;
}

/**
 * Cross-field bound: every step index must be below `total_steps`, so a
 * client cannot mark a step that does not exist as done (which would complete
 * the row early).
 */
function StepsBelowTotal(target: object, propertyKey: string) {
  registerDecorator({
    name: 'stepsBelowTotal',
    target: target.constructor,
    propertyName: propertyKey,
    options: { message: `${propertyKey} must all be below total_steps` },
    validator: {
      validate: (value: unknown, args: ValidationArguments) => {
        const total = totalStepsOf(args.object);
        return (
          Array.isArray(value) &&
          typeof total === 'number' &&
          value.every((v) => typeof v === 'number' && v < total)
        );
      },
    },
  });
}

/** `current_step` may equal `total_steps` (the wizard is past its last step). */
function AtMostTotalSteps(target: object, propertyKey: string) {
  registerDecorator({
    name: 'atMostTotalSteps',
    target: target.constructor,
    propertyName: propertyKey,
    options: { message: `${propertyKey} must not exceed total_steps` },
    validator: {
      validate: (value: unknown, args: ValidationArguments) => {
        const total = totalStepsOf(args.object);
        return (
          typeof value === 'number' &&
          typeof total === 'number' &&
          value <= total
        );
      },
    },
  });
}

export class CreateOnboardingStateDto {
  @ApiProperty({
    description: 'User persona',
    enum: ONBOARDING_PERSONAS,
    maxLength: ONBOARDING_PERSONA_MAX,
  })
  @IsString()
  @IsIn(ONBOARDING_PERSONAS)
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
  @AtMostTotalSteps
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
    description: 'Distinct indices of completed steps, each below total_steps',
    type: 'array',
    items: { type: 'integer', minimum: 0, maximum: ONBOARDING_MAX_STEP },
    uniqueItems: true,
    maxItems: ONBOARDING_MAX_STEP_LIST,
  })
  @IsArray()
  @ArrayMaxSize(ONBOARDING_MAX_STEP_LIST)
  @ArrayUnique()
  @IsInt({ each: true })
  @Min(0, { each: true })
  @Max(ONBOARDING_MAX_STEP, { each: true })
  @StepsBelowTotal
  completed_steps!: number[];

  @ApiProperty({
    description: 'Distinct indices of skipped steps, each below total_steps',
    type: 'array',
    items: { type: 'integer', minimum: 0, maximum: ONBOARDING_MAX_STEP },
    uniqueItems: true,
    maxItems: ONBOARDING_MAX_STEP_LIST,
  })
  @IsArray()
  @ArrayMaxSize(ONBOARDING_MAX_STEP_LIST)
  @ArrayUnique()
  @IsInt({ each: true })
  @Min(0, { each: true })
  @Max(ONBOARDING_MAX_STEP, { each: true })
  @StepsBelowTotal
  skipped_steps!: number[];

  @ApiProperty({
    description:
      'Client correlation ID; a repeat of the stored value is an idempotent replay',
    maxLength: 255,
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  @NoNul
  correlation_id!: string;

  @ApiProperty({
    description: `Additional metadata (at most ${ONBOARDING_METADATA_MAX_BYTES} bytes as JSON)`,
    type: 'object',
    additionalProperties: true,
  })
  @IsObject()
  @MaxJsonBytes(ONBOARDING_METADATA_MAX_BYTES)
  @NoNul
  metadata!: Record<string, unknown>;
}
