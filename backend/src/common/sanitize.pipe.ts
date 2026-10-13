import {
  Injectable,
  ArgumentMetadata,
  BadRequestException,
  ValidationPipe,
  ValidationError,
} from '@nestjs/common';
import * as xssLib from 'xss';

const xss = xssLib as unknown as (str: string) => string;

function sanitize(value: unknown): unknown {
  if (typeof value === 'string') {
    return xss(value);
  }
  if (Array.isArray(value)) {
    return value.map(sanitize);
  }
  if (value !== null && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>).map(([k, v]) => [k, sanitize(v)]),
    );
  }
  return value;
}

@Injectable()
export class SanitizePipe extends ValidationPipe {
  constructor() {
    super({
      transform: true,
      whitelist: true,
      forbidNonWhitelisted: true,
      exceptionFactory: (errors: ValidationError[]) => new BadRequestException(errors),
    });
  }

  override transform(value: unknown, metadata: ArgumentMetadata) {
    if (metadata.type === 'body' && value && typeof value === 'object') {
      const sanitized = sanitize(value as Record<string, unknown>);
      Object.assign(value as Record<string, unknown>, sanitized as Record<string, unknown>);
    }
    return super.transform(value, metadata);
  }
}
