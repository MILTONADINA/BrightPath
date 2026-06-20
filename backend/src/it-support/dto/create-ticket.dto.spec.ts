import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { CreateTicketDto } from './create-ticket.dto';

async function errorsFor(payload: Record<string, unknown>) {
  const dto = plainToInstance(CreateTicketDto, payload);
  const errors = await validate(dto, {
    whitelist: true,
    forbidNonWhitelisted: true,
  });
  return errors.flatMap((e) =>
    Object.keys(e.constraints ?? {}).map(() => e.property),
  );
}

const validBase = {
  title: 'Projector not working',
  category: 'hardware',
  priority: 'normal' as const,
};

describe('CreateTicketDto', () => {
  it('accepts a minimal valid ticket', async () => {
    expect(await errorsFor(validBase)).toEqual([]);
  });

  it('accepts a fully-populated ticket', async () => {
    expect(
      await errorsFor({
        ...validBase,
        description: 'The projector in room 12 fails to power on.',
      }),
    ).toEqual([]);
  });

  // Anti-spoof: requested_by is derived server-side from the JWT sub and is NOT
  // a DTO field, so forbidNonWhitelisted must reject any client attempt to set it.
  it('rejects a client-supplied requested_by (whitelist guard)', async () => {
    expect(
      await errorsFor({ ...validBase, requested_by: 'someone-else' }),
    ).toContain('requested_by');
  });

  // R34-01: POST /it-support/tickets is @SkipRoles (any authenticated user).
  // Without @MaxLength a student/parent could store ~10MB strings in
  // tenant_settings.settings JSONB (storage bloat / cheap per-tenant DoS).
  it('rejects an over-length title (>200)', async () => {
    expect(await errorsFor({ ...validBase, title: 'a'.repeat(201) })).toContain(
      'title',
    );
  });

  it('rejects an over-length description (>5000)', async () => {
    expect(
      await errorsFor({ ...validBase, description: 'a'.repeat(5001) }),
    ).toContain('description');
  });

  it('rejects an over-length category (>100)', async () => {
    expect(
      await errorsFor({ ...validBase, category: 'a'.repeat(101) }),
    ).toContain('category');
  });

  it('accepts a title at the 200-char boundary', async () => {
    expect(await errorsFor({ ...validBase, title: 'a'.repeat(200) })).toEqual(
      [],
    );
  });

  it('rejects an unknown priority', async () => {
    expect(await errorsFor({ ...validBase, priority: 'urgent' })).toContain(
      'priority',
    );
  });
});
