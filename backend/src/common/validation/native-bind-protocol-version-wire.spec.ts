import { DomainException } from '../errors/domain.exception';
import { NativeBindDto } from '../../auth/dto/native-session.dto';
import { BrightPathValidationPipe } from './brightpath-validation.pipe';

/**
 * ADR-012 7.1 bind: the global pipe accepts the exact request body the
 * generated Flutter client puts on the wire. The two JSON strings are the
 * bytes asserted by apps/flutter/test/core/auth/generated_native_session_port_test.dart
 * (protocolVersion is the JSON number 1, never the string "1").
 */
describe('NativeBindDto protocolVersion as the mobile client sends it', () => {
  const pipe = new BrightPathValidationPipe();
  const meta = { type: 'body' as const, metatype: NativeBindDto };
  const generation = 'a'.repeat(32);

  it('accepts {"protocolVersion":1} and keeps it as the number 1', async () => {
    const body: NativeBindDto = await pipe.transform(
      JSON.parse('{"protocolVersion":1}'),
      meta,
    );
    expect(body.protocolVersion).toBe(1);
  });

  it('accepts protocolVersion 1 alongside a valid generation', async () => {
    const body: NativeBindDto = await pipe.transform(
      JSON.parse(`{"protocolVersion":1,"generation":"${generation}"}`),
      meta,
    );
    expect(body).toMatchObject({ protocolVersion: 1, generation });
  });

  it('refuses the string "1" the old generated client would have sent', async () => {
    for (const raw of ['{"protocolVersion":"1"}', '{"protocolVersion":2}']) {
      const error: unknown = await pipe.transform(JSON.parse(raw), meta).then(
        () => undefined,
        (e: unknown) => e,
      );
      expect(error).toBeInstanceOf(DomainException);
      expect(error).toMatchObject({ code: 'VALIDATION.FIELD_INVALID' });
      expect((error as DomainException).getStatus()).toBe(400);
    }
  });
});
