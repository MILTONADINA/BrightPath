import { Transform } from 'class-transformer';
import { IsIn, IsString, ValidationOptions } from 'class-validator';
import {
  normalizeCurrencyCode,
  SUPPORTED_ISO_4217_CURRENCIES,
} from './iso-currency';

/** Normalize and validate an ISO-4217 key before it reaches storage/query code. */
export function IsCanonicalCurrencyCode(
  options?: ValidationOptions,
): PropertyDecorator {
  const transform = Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? normalizeCurrencyCode(value) : value,
  );
  const isString = IsString(options);
  const isSupported = IsIn(SUPPORTED_ISO_4217_CURRENCIES, {
    message: 'currency must be a supported ISO 4217 code',
    ...options,
  });
  return (target, propertyKey) => {
    transform(target, propertyKey);
    isString(target, propertyKey);
    isSupported(target, propertyKey);
  };
}
