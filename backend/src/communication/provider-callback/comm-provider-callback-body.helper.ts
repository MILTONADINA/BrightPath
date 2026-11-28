import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { CommProviderCallbackBodyDto } from '../dto/comm-provider-callback.dto';

/**
 * features/feature-55 API Requirements: "All request and response bodies use DTOs
 * (Feature 53) except the raw callback body, which is verified before parsing."
 *
 * Called by CommProviderCallbackService only AFTER the named provider's verifier
 * has accepted the signature over these exact bytes. It applies the same
 * CommProviderCallbackBodyDto rules the global validation pipe would (whitelist,
 * forbidNonWhitelisted), so an authenticated envelope is still bounded; it returns
 * null for anything that is not one well-formed envelope, never a reason.
 */
/**
 * The exact bytes received: the route-scoped express.raw parser (app-setup) yields a
 * Buffer body; otherwise Nest's rawBody capture. A parsed object is never accepted.
 */
export function exactCallbackBytes(req: {
  body?: unknown;
  rawBody?: unknown;
}): Buffer | undefined {
  if (Buffer.isBuffer(req.body)) return req.body;
  if (Buffer.isBuffer(req.rawBody)) return req.rawBody;
  return undefined;
}

export function parseVerifiedCommProviderCallbackBody(
  rawBody: Buffer,
): CommProviderCallbackBodyDto | null {
  let json: unknown;
  try {
    json = JSON.parse(rawBody.toString('utf8'));
  } catch {
    return null;
  }
  if (!json || typeof json !== 'object' || Array.isArray(json)) return null;
  const dto = plainToInstance(CommProviderCallbackBodyDto, json);
  const errors = validateSync(dto, {
    whitelist: true,
    forbidNonWhitelisted: true,
    forbidUnknownValues: true,
  });
  return errors.length === 0 ? dto : null;
}
