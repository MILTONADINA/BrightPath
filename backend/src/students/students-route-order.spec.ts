import { ExecutionContext, INestApplication, Type } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { PrismaService } from '../prisma/prisma.service';
import { StudentSchoolScopeGuard } from '../common/guards/school-scoped-resource.guards';
import { ParentChildGuard } from '../common/guards/parent-child.guard';
import { injectGet } from '../../test/support/in-memory-http-request';
import { ChildConsentPolicyController } from './child-consent-policy.controller';
import { ChildConsentPolicyService } from './child-consent-policy.service';
import { StudentsController } from './students.controller';
import { StudentsModule } from './students.module';
import { StudentsService } from './students.service';

const POLICY = {
  enabled: true,
  minorAgeThreshold: 16,
  consentBasis: 'school_authorization',
  requireGuardianForMinor: true,
};

const policyService = { getPolicy: jest.fn().mockResolvedValue(POLICY) };
const studentsService = { findOne: jest.fn().mockResolvedValue({ id: 's1' }) };

const setUser = {
  canActivate(context: ExecutionContext) {
    context.switchToHttp().getRequest().user = {
      sub: 'user-1',
      tenant_id: 'tenant-1',
    };
    return true;
  },
};

// Read the competing controllers from the real module metadata so the test app
// preserves production registration order without booting unrelated providers.
const orderedControllers = (
  Reflect.getMetadata('controllers', StudentsModule) as Type<unknown>[]
).filter(
  (controller) =>
    controller === ChildConsentPolicyController ||
    controller === StudentsController,
);

describe('students route resolution (child-consent-policy vs :id)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const moduleRef: TestingModule = await Test.createTestingModule({
      controllers: orderedControllers,
      providers: [
        // StudentsListReadGuard (INV-AUTHZ-046) injects PrismaService.
        { provide: PrismaService, useValue: {} },
        { provide: ChildConsentPolicyService, useValue: policyService },
        { provide: StudentsService, useValue: studentsService },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue(setUser)
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(ParentChildGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(StudentSchoolScopeGuard)
      .useValue({ canActivate: () => true })
      .compile();

    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api/v1');
    await app.init();
  });

  afterAll(async () => app?.close());

  it('registers the literal controller before the catch-all controller', () => {
    expect(orderedControllers).toEqual([
      ChildConsentPolicyController,
      StudentsController,
    ]);
  });

  it('GET /students/child-consent-policy reaches the policy handler', async () => {
    const response = await injectGet(
      app,
      '/api/v1/students/child-consent-policy',
    );

    expect(response.status).toBe(200);
    expect(response.body).toEqual(POLICY);
    expect(policyService.getPolicy).toHaveBeenCalledWith('tenant-1');
    expect(studentsService.findOne).not.toHaveBeenCalled();
  });
});
