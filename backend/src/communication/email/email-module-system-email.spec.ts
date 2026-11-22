import { Test, type TestingModule } from '@nestjs/testing';
import { EmailModule } from './email.module';
import { SystemEmailResolverRegistry } from './system-email/system-email-resolver.registry';
import { EmailService } from './email.service';

/**
 * Slice C wiring proof: the real module, its real providers, and the real
 * registry. Two purposes must be bound exactly once, at module init.
 */
describe('EmailModule system-email wiring', () => {
  let moduleRef: TestingModule;

  beforeAll(async () => {
    moduleRef = await Test.createTestingModule({
      imports: [EmailModule],
    }).compile();
    await moduleRef.init();
  });

  afterAll(async () => {
    await moduleRef?.close();
  });

  it('binds each installed purpose to its resolver at module init', () => {
    const registry = moduleRef.get(SystemEmailResolverRegistry);
    expect(registry.get('PASSWORD_RECOVERY_LINK')).toBeDefined();
    expect(registry.get('ACCOUNT_SETUP_LINK')).toBeDefined();
    expect(registry.get('SIGNUP_RESUME_LINK')).toBeUndefined();
  });

  it('keeps the email operation with the same module', () => {
    expect(moduleRef.get(EmailService)).toBeInstanceOf(EmailService);
  });
});
