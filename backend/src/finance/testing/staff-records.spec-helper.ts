/**
 * Real wiring for the staff finance reads (feature 19, cloud screens). A
 * disposable local whole-migration-chain PostgreSQL database, the real
 * Passport strategy and guards, the real controllers and services, and the
 * finance grant written by POST /access/role-grants. Synthetic rows only.
 */
import { randomUUID } from 'node:crypto';
import {
  INestApplication,
  Provider,
  Type,
  ValidationPipe,
} from '@nestjs/common';
import { PassportModule } from '@nestjs/passport';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { PrismaService } from '../../prisma/prisma.service';
import { SupabaseStrategy } from '../../auth/supabase.strategy';
import { RoleGrantsController } from '../../auth/role-grants/role-grants.controller';
import { RoleGrantsService } from '../../auth/role-grants/role-grants.service';
import { ROLE_CAPABILITIES } from '../../auth/role-grants/first-school-role.catalogue';
import { UxJourneysCapabilitiesController } from '../../ux-journeys/ux-journeys-capabilities.controller';
import { UxJourneysCapabilitiesService } from '../../ux-journeys/ux-journeys-capabilities.service';
import {
  StagingUxOperationGrants,
  StagingUxReleaseCatalogue,
} from '../../ux-journeys/staging-release-catalogue.adapter';
import {
  UX_OPERATION_GRANTS,
  UX_RELEASE_CATALOGUE,
} from '../../ux-journeys/release-catalogue.port';

const SUPABASE_URL = 'http://127.0.0.1:9';
const SECRET = 'screens-finance-local-test-secret-not-a-credential';

export function ownedDatabaseUrl(): string {
  const raw = process.env.SCREENS_POSTGRES_URL;
  if (!raw)
    throw new Error(
      'SCREENS_POSTGRES_URL is required: no ambient database fallback',
    );
  const url = new URL(raw);
  if (
    !['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname) ||
    !/^bp_job_screens_[a-z0-9_]+$/.test(url.pathname.slice(1)) ||
    process.env.DATABASE_URL !== raw
  ) {
    throw new Error(
      'requires an explicit owned loopback bp_job_screens_* database',
    );
  }
  return raw;
}

export interface Person {
  id: string;
  session: string;
}

export interface StaffRecordsWorld {
  tenant: string;
  school: string;
  sibling: string;
  admin: Person;
  clerk: Person;
  /** Holds an `admin` role label and no grant. */
  labelled: Person;
  invoice: string;
  payment: string;
  siblingInvoice: string;
  siblingPayment: string;
}

async function seedPerson(
  db: PrismaService,
  tenant: string,
  school: string,
): Promise<Person> {
  const id = randomUUID();
  await db.$executeRaw`INSERT INTO auth.users (id) VALUES (${id}::uuid)`;
  await db.public_users.create({
    data: {
      id,
      tenant_id: tenant,
      email: `${id}@example.test`,
      first_name: 'Synthetic',
      last_name: 'Person',
    },
  });
  await db.profiles.create({
    data: {
      id,
      tenant_id: tenant,
      organization_id: school,
      full_name: 'Synthetic person',
      email: `${id}@example.test`,
    },
  });
  return { id, session: randomUUID() };
}

async function seedMoney(
  db: PrismaService,
  tenant: string,
  school: string,
  year: string,
  author: string,
  label: string,
) {
  const student = await db.students.create({
    data: {
      tenant_id: tenant,
      organization_id: school,
      admission_number: `SCR-${label}`,
      first_name: 'Synthetic',
      last_name: `Learner ${label}`,
    },
  });
  const invoice = await db.invoices.create({
    data: {
      tenant_id: tenant,
      organization_id: school,
      student_id: student.id,
      academic_year_id: year,
      invoice_number: `INV-SCR-${label}`,
      issue_date: new Date('2026-12-01T00:00:00Z'),
      due_date: new Date('2026-12-31T00:00:00Z'),
      subtotal: '500.00',
      total_amount: '500.00',
      amount_paid: '100.00',
      balance: '400.00',
      status: 'partial',
      currency: 'KES',
      created_by: author,
      invoiceItems: {
        create: {
          tenant_id: tenant,
          description: 'Tuition term 3',
          quantity: 1,
          unit_price: '500.00',
          amount: '500.00',
        },
      },
    },
  });
  const payment = await db.payments.create({
    data: {
      tenant_id: tenant,
      organization_id: school,
      student_id: student.id,
      invoice_id: invoice.id,
      receipt_number: `RCT-SCR-${label}`,
      amount: '100.00',
      currency: 'KES',
      payment_method: 'cash',
      payment_date: new Date('2026-12-05T00:00:00Z'),
      status: 'completed',
    },
  });
  return { invoice: invoice.id, payment: payment.id };
}

export async function seedStaffRecordsWorld(
  db: PrismaService,
): Promise<StaffRecordsWorld> {
  const tenant = randomUUID();
  const school = randomUUID();
  const sibling = randomUUID();
  await db.tenants.create({
    data: {
      id: tenant,
      name: 'Synthetic screens tenant',
      type: 'school',
      slug: `screens-${tenant}`,
      country_code: 'KE',
      timezone: 'Africa/Nairobi',
      currency: 'KES',
      status: 'active',
      is_active: true,
    },
  });
  // A leaf organization and its school profile commit together (ADR-006).
  for (const id of [school, sibling]) {
    await db.$transaction(async (tx) => {
      await tx.organizations.create({
        data: {
          id,
          tenant_id: tenant,
          name: 'Synthetic school',
          type: 'school',
          is_active: true,
        },
      });
      await tx.schools.create({
        data: { tenant_id: tenant, organization_id: id, name: 'Synthetic' },
      });
    });
  }
  const admin = await seedPerson(db, tenant, school);
  const clerk = await seedPerson(db, tenant, school);
  const labelled = await seedPerson(db, tenant, school);
  await db.user_roles.create({
    data: { user_id: labelled.id, tenant_id: tenant, role: 'admin' },
  });
  // The school administrator grant is what operator provisioning writes.
  await db.access_grants.create({
    data: {
      tenant_id: tenant,
      organization_id: school,
      scope_kind: 'SCHOOL',
      principal_id: admin.id,
      role: 'school_administrator',
      operations: [...ROLE_CAPABILITIES.school_administrator],
      effective_from: new Date('2026-01-01T00:00:00Z'),
      status: 'ACTIVE',
      granted_by: clerk.id,
      intent_id: randomUUID(),
      request_digest: '0'.repeat(64),
      grant_key: randomUUID(),
    },
  });
  const year = await db.academic_years.create({
    data: {
      tenant_id: tenant,
      name: '2026',
      start_date: new Date('2026-01-01T00:00:00Z'),
      end_date: new Date('2026-12-31T00:00:00Z'),
      status: 'active',
    },
  });
  const a = await seedMoney(db, tenant, school, year.id, admin.id, 'A');
  const b = await seedMoney(db, tenant, sibling, year.id, admin.id, 'B');
  return {
    tenant,
    school,
    sibling,
    admin,
    clerk,
    labelled,
    invoice: a.invoice,
    payment: a.payment,
    siblingInvoice: b.invoice,
    siblingPayment: b.payment,
  };
}

export async function bootStaffRecordsApp(
  db: PrismaService,
  controllers: Type[],
  providers: Provider[],
): Promise<INestApplication> {
  process.env.SUPABASE_URL = SUPABASE_URL;
  process.env.SUPABASE_JWT_SECRET = SECRET;
  process.env.AUTH_JWKS_VALIDATION = 'dual';
  // The signed staging manifest's projection: the release authority, not a grant.
  const published = new Set(['BP-STATEMENT-VIEW-001'] as const);
  const moduleRef = await Test.createTestingModule({
    imports: [PassportModule],
    controllers: [
      ...controllers,
      RoleGrantsController,
      UxJourneysCapabilitiesController,
    ],
    providers: [
      { provide: PrismaService, useValue: db },
      SupabaseStrategy,
      RoleGrantsService,
      UxJourneysCapabilitiesService,
      {
        provide: UX_RELEASE_CATALOGUE,
        // No operator release: the platform projection is never asked here.
        useValue: new StagingUxReleaseCatalogue(published, {}),
      },
      {
        provide: UX_OPERATION_GRANTS,
        useValue: new StagingUxOperationGrants(db, published),
      },
      ...providers,
    ],
  })
    // Collaborators of write handlers these tests never call.
    .useMocker(() => ({}))
    .compile();
  const app = moduleRef.createNestApplication({ logger: false });
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  await app.init();
  return app;
}

/**
 * The spec supplies the signer: only one non-spec source file may import the
 * JWT library (supabase-token-call-sites contract).
 */
export type TestTokenSigner = (
  payload: object,
  secret: string,
  options: {
    algorithm: 'HS256';
    audience: string;
    issuer: string;
    expiresIn: number;
  },
) => string;

export function bearer(
  sign: TestTokenSigner,
  world: StaffRecordsWorld,
  person: Person,
): string {
  const now = Math.floor(Date.now() / 1000);
  const token = sign(
    {
      sub: person.id,
      role: 'authenticated',
      session_id: person.session,
      app_metadata: { tenant_id: world.tenant },
      iat: now,
      amr: [{ method: 'password', timestamp: now }],
    },
    SECRET,
    {
      algorithm: 'HS256',
      audience: 'authenticated',
      issuer: `${SUPABASE_URL}/auth/v1`,
      expiresIn: 600,
    },
  );
  return `Bearer ${token}`;
}

/** The school administrator issues finance_preparer through the product route. */
export async function issueFinancePreparer(
  app: INestApplication,
  db: PrismaService,
  world: StaffRecordsWorld,
  sign: TestTokenSigner,
): Promise<{ status: number; body: unknown }> {
  // The administrator's fresh password re-authentication (session state).
  await db.session_reauth_proofs.create({
    data: {
      tenant_id: world.tenant,
      user_id: world.admin.id,
      session_id: world.admin.session,
      authenticated_at: new Date(),
    },
  });
  return request(app.getHttpServer() as Parameters<typeof request>[0])
    .post('/access/role-grants')
    .set('Authorization', bearer(sign, world, world.admin))
    .send({
      intent_id: randomUUID(),
      principal_id: world.clerk.id,
      role: 'finance_preparer',
      organization_id: world.school,
    });
}
