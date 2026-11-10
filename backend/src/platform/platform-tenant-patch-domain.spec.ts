import { ValidationPipe, ArgumentMetadata } from '@nestjs/common';
import { UpdateTenantDto } from './dto/update-tenant.dto';

// BP-TENANT-DOMAIN-VERIFY-001 (FR-021): a PATCH carrying `domain` is refused by
// the global whitelist pipe (app-setup.ts: whitelist + forbidNonWhitelisted),
// so tenants.domain can only change through the DNS challenge.
describe('BP-TENANT-DOMAIN-VERIFY-001 FR-021: PATCH /platform/tenants/:id rejects domain', () => {
  const pipe = new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
  });
  const meta: ArgumentMetadata = {
    type: 'body',
    metatype: UpdateTenantDto,
    data: '',
  };

  it('refuses a body that carries domain with a 400 before the service runs', async () => {
    const body = { name: 'Renamed', domain: 'evil.example.org' };
    await expect(pipe.transform(body, meta)).rejects.toMatchObject({
      status: 400,
    });
  });

  it('still accepts a plain rename without domain', async () => {
    const body = { name: 'Renamed' };
    await expect(pipe.transform(body, meta)).resolves.toMatchObject({
      name: 'Renamed',
    });
  });
});
