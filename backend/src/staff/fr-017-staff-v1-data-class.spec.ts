import { BadRequestException, ValidationPipe } from '@nestjs/common';
import { CreateStaffDto } from './dto/create-staff.dto';
import { UpdateStaffDto } from './dto/update-staff.dto';
import { ErrorCode } from '../common/errors/error-codes';
import { DomainException } from '../common/errors/domain.exception';
import {
  type ActiveReleaseProfile,
  admittedStaffAccountFields,
  bindStaffV1ProfileSource,
  STAFF_ACCOUNT_CORE_FIELDS,
  StaffV1DataClassProfileBinder,
} from './staff-v1-data-class.helper';
import { updateStaffRecord } from './staff-update.helper';
import {
  findStaffDirectoryPage,
  findStaffDirectoryRecord,
  STAFF_DIRECTORY_FORBIDDEN_COLUMNS,
} from './staff-directory-select';
import { StaffByUserService } from './staff-by-user.service';

/**
 * Feature 17 FR-017 (BP-EMPLOYMENT-DATA-PURPOSE-001, BP-GLOBAL-AC-007):
 * under FIRST_SCHOOL_PORTAL_V1 a POST/PATCH /staff carrying any V1-excluded
 * field returns 400 with zero rows changed, and no staff read response
 * contains such a column, including values already stored.
 */

const pipe = new ValidationPipe({
  whitelist: true,
  forbidNonWhitelisted: true,
  transform: true,
  exceptionFactory: (errors) =>
    new BadRequestException({
      message: 'Validation failed',
      errors: errors.map((e) => ({
        field: e.property,
        constraints: e.constraints,
      })),
    }),
});

const validCreate = {
  fullName: 'Jane Doe',
  email: 'jane.doe@school.example',
  role: 'teacher',
};

async function rejection(metatype: unknown, body: Record<string, unknown>) {
  try {
    await pipe.transform(body, { type: 'body', metatype: metatype as never });
  } catch (error) {
    return error as BadRequestException;
  }
  return null;
}

function codes(error: BadRequestException | null): string[] {
  const body = error?.getResponse() as {
    errors?: { constraints?: Record<string, string> }[];
  };
  return (body?.errors ?? []).flatMap((e) => Object.keys(e.constraints ?? {}));
}

const UNSIGNED_EMPTY_RELEASE_PROFILE: ActiveReleaseProfile = { signed: false };

function signedProfile(admitted: string[]): ActiveReleaseProfile {
  return {
    ...UNSIGNED_EMPTY_RELEASE_PROFILE,
    profileId: 'FIRST_SCHOOL_PORTAL_V1',
    signed: true,
    dataClasses: [{ data_class: 'staff_account', admitted_fields: admitted }],
  } as ActiveReleaseProfile;
}

const STORED_ROW = {
  id: 'staff-1',
  tenant_id: 'tenant-1',
  organization_id: 'org-1',
  user_id: 'user-1',
  profile_id: 'user-1',
  staff_number: 'STF-001',
  phone: '+254700000001',
  national_id: '12345678',
  bank_account_number: '000111222',
  tax_pin: 'A001',
  salary: '85000.00',
  date_of_birth: new Date('1990-01-01'),
};

/** Simulates Prisma: only SELECTED columns come back from a stored row. */
function project(select: Record<string, unknown>) {
  return Object.fromEntries(
    Object.keys(select)
      .filter((k) => k in STORED_ROW)
      .map((k) => [k, (STORED_ROW as Record<string, unknown>)[k]]),
  );
}

afterEach(() => bindStaffV1ProfileSource(null));

describe('FR-017 V1 staff data-class containment', () => {
  describe('POST /staff (CreateStaffDto)', () => {
    it('admits the section 5 staff-account fields only', async () => {
      await expect(
        pipe.transform(
          {
            ...validCreate,
            organizationId: '7f1b6a2e-1c1d-4c3e-9a8b-2d4e6f8a0b1c',
          },
          { type: 'body', metatype: CreateStaffDto },
        ),
      ).resolves.toBeInstanceOf(CreateStaffDto);
    });

    it.each([
      ['phone', '+254712345678'],
      ['dateOfBirth', '1990-05-20'],
      ['gender', 'female'],
      ['employeeType', 'full_time'],
      ['hireDate', '2025-01-15'],
    ])(
      'rejects a present %s with 400 STAFF.DATA_CLASS.NOT_ADMITTED',
      async (field, value) => {
        const error = await rejection(CreateStaffDto, {
          ...validCreate,
          [field]: value,
        });
        expect(error).toBeInstanceOf(BadRequestException);
        expect(error?.getStatus()).toBe(400);
        expect(codes(error)).toContain(ErrorCode.STAFF_DATA_CLASS_NOT_ADMITTED);
        // Names only: the rejected value never echoes back.
        expect(JSON.stringify(error?.getResponse())).not.toContain(value);
      },
    );
  });

  describe('PATCH /staff/:id (UpdateStaffDto)', () => {
    it.each([
      ['national_id', '12345678'],
      ['phone', '+254712345678'],
      ['phone_secondary', '+254712345679'],
      ['address', '1 Road'],
      ['emergency_contact_name', 'Kin'],
      ['emergency_contact_phone', '+254700000009'],
      ['emergency_contact_relationship', 'sibling'],
      ['date_of_birth', '1990-05-20'],
      ['bank_name', 'Bank'],
      ['bank_account_number', '000111222'],
      ['bank_branch', 'Branch'],
      ['tax_pin', 'A001'],
      ['nssf_number', 'N1'],
      ['nhif_number', 'H1'],
      ['salary', '85000.00'],
      ['termination_date', '2026-01-01'],
      ['termination_reason', 'reason'],
    ])('rejects a present %s with 400', async (field, value) => {
      const error = await rejection(UpdateStaffDto, { [field]: value });
      expect(error?.getStatus()).toBe(400);
      expect(codes(error)).toContain(ErrorCode.STAFF_DATA_CLASS_NOT_ADMITTED);
    });

    it('changes zero rows when an excluded field is present (service backstop)', () => {
      const $transaction = jest.fn();
      const prisma = { $transaction } as never;
      expect(() =>
        updateStaffRecord(prisma, 'staff-1', 'tenant-1', {
          phone: '+254700',
        } as never),
      ).toThrow(DomainException);
      expect($transaction).not.toHaveBeenCalled();
    });

    it('reports the registered 400 code from the backstop', () => {
      expect.assertions(2);
      try {
        updateStaffRecord({ $transaction: jest.fn() } as never, 's', 't', {
          tax_pin: 'A001',
        } as never);
      } catch (error) {
        expect((error as DomainException).getStatus()).toBe(400);
        expect((error as DomainException).code).toBe(
          ErrorCode.STAFF_DATA_CLASS_NOT_ADMITTED,
        );
      }
    });
  });

  describe('allowlist follows the signed profile, never a code default', () => {
    it('fails closed to the core floor while no profile is signed', () => {
      expect(
        [...admittedStaffAccountFields(UNSIGNED_EMPTY_RELEASE_PROFILE)].sort(),
      ).toEqual([...STAFF_ACCOUNT_CORE_FIELDS].sort());
    });

    it('ignores data classes on an unsigned profile', async () => {
      bindStaffV1ProfileSource(() => ({
        ...signedProfile([
          'name',
          'work_email',
          'role_grants',
          'personal_phone',
        ]),
        signed: false,
      }));
      const error = await rejection(CreateStaffDto, {
        ...validCreate,
        phone: '+254700',
      });
      expect(codes(error)).toContain(ErrorCode.STAFF_DATA_CLASS_NOT_ADMITTED);
    });

    it('fails closed when the profile source throws', async () => {
      bindStaffV1ProfileSource(() => {
        throw new Error('unreadable');
      });
      const error = await rejection(CreateStaffDto, {
        ...validCreate,
        gender: 'f',
      });
      expect(codes(error)).toContain(ErrorCode.STAFF_DATA_CLASS_NOT_ADMITTED);
    });

    it('admits a field once the signed staff_account row lists it', async () => {
      bindStaffV1ProfileSource(() =>
        signedProfile(['name', 'work_email', 'role_grants', 'personal_phone']),
      );
      await expect(
        pipe.transform(
          { ...validCreate, phone: '+254700' },
          { type: 'body', metatype: CreateStaffDto },
        ),
      ).resolves.toBeInstanceOf(CreateStaffDto);
    });

    it('narrows below the floor when the signed row omits a core field', async () => {
      bindStaffV1ProfileSource(() => signedProfile(['name', 'role_grants']));
      const error = await rejection(CreateStaffDto, validCreate);
      expect(codes(error)).toContain(ErrorCode.STAFF_DATA_CLASS_NOT_ADMITTED);
    });

    it('binds the injected profile through the DI binder', async () => {
      new StaffV1DataClassProfileBinder(signedProfile(['name'])).onModuleInit();
      const error = await rejection(CreateStaffDto, validCreate);
      expect(codes(error)).toContain(ErrorCode.STAFF_DATA_CLASS_NOT_ADMITTED);
    });

    it('stays at the floor when the DI binder has no profile provider', async () => {
      new StaffV1DataClassProfileBinder(undefined).onModuleInit();
      await expect(
        pipe.transform(validCreate, { type: 'body', metatype: CreateStaffDto }),
      ).resolves.toBeInstanceOf(CreateStaffDto);
    });
  });

  describe('reads never return an excluded column, even when stored', () => {
    it.each(['findAll', 'findOne', 'byUser'] as const)('%s', async (path) => {
      const findMany = jest.fn(
        async (args: { select: Record<string, unknown> }) => [
          project(args.select),
        ],
      );
      const findFirst = jest.fn(
        async (args: { select: Record<string, unknown> }) =>
          project(args.select),
      );
      const prisma = {
        staff: { findMany, findFirst, count: jest.fn(async () => 1) },
      } as never;
      const result =
        path === 'findAll'
          ? (await findStaffDirectoryPage(prisma, { tenantId: 'tenant-1' }))
              .data[0]
          : path === 'findOne'
            ? await findStaffDirectoryRecord(prisma, 'staff-1', 'tenant-1')
            : await new StaffByUserService(prisma).findByUserId(
                'user-1',
                'tenant-1',
              );
      for (const column of STAFF_DIRECTORY_FORBIDDEN_COLUMNS) {
        expect(result).not.toHaveProperty(column);
      }
      expect(result).toHaveProperty('id', 'staff-1');
    });

    it('GET /staff/teachers projects only the user id and name', async () => {
      const findMany = jest.fn().mockResolvedValue([]);
      await new StaffByUserService({
        staff: { findMany },
      } as never).listTeachers('tenant-1');
      expect(findMany.mock.calls[0][0].select).toEqual({
        user_id: true,
        profile_id: true,
        profiles: { select: { full_name: true } },
      });
    });
  });
});
