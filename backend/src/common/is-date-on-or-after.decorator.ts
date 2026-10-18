import {
  ValidateBy,
  ValidationArguments,
  ValidationOptions,
} from 'class-validator';

/** Cross-field ordering for already validated YYYY-MM-DD keys. */
export function IsDateOnOrAfter(
  earlierProperty: string,
  validationOptions?: ValidationOptions,
): PropertyDecorator {
  return ValidateBy(
    {
      name: 'isDateOnOrAfter',
      constraints: [earlierProperty],
      validator: {
        validate(value: unknown, args: ValidationArguments): boolean {
          if (value === undefined || value === null) return true;
          const earlier = (args.object as Record<string, unknown>)[
            earlierProperty
          ];
          if (earlier === undefined || earlier === null) return true;
          return (
            typeof value === 'string' &&
            typeof earlier === 'string' &&
            value >= earlier
          );
        },
        defaultMessage(): string {
          return `to must be on or after ${earlierProperty}`;
        },
      },
    },
    validationOptions,
  );
}
