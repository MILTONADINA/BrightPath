/**
 * Wiring wave o (J004, P1#58): the aggregate module compiles with its real
 * providers and AppModule imports it.
 */
import { Test } from '@nestjs/testing';
import { AcademicPublicationPolicyController } from '../academic-publication/academic-publication-policy.controller';
import { AcademicPublicationPolicyService } from '../academic-publication/academic-publication-policy.service';
import { loadAppModule } from '../common/testing/app-module-routes.spec-helper';
import { PrismaModule } from '../prisma/prisma.module';
import { WaveOWiringModule } from './wave-o.wiring.module';

describe('AC2 wave o wiring module', () => {
  it('compiles with its real providers', async () => {
    const compiled = await Test.createTestingModule({
      imports: [PrismaModule, WaveOWiringModule],
    }).compile();

    expect(() =>
      compiled.get(AcademicPublicationPolicyController, { strict: false }),
    ).not.toThrow();
    expect(
      compiled.get(AcademicPublicationPolicyService, { strict: false }),
    ).toBeInstanceOf(AcademicPublicationPolicyService);
    await compiled.close();
  });

  it('is imported by AppModule', () => {
    const imports: unknown = Reflect.getMetadata('imports', loadAppModule());

    expect(imports).toContain(WaveOWiringModule);
  });
});
