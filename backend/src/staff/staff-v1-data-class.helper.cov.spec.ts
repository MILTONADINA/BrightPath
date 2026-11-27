import {
  STAFF_ACCOUNT_CORE_FIELDS,
  STAFF_ACCOUNT_DATA_CLASS,
  admittedStaffAccountFields,
  bindStaffV1ProfileSource,
  currentStaffProfile,
  StaffV1DataClassProfileBinder,
} from './staff-v1-data-class.helper';

describe('staff v1 profile edges', () => {
  afterEach(() => bindStaffV1ProfileSource(null));

  it('returns the floor when the profile throws or fields are not strings', () => {
    const trap = {
      get signed() {
        throw new Error('boom');
      },
    };
    expect([...admittedStaffAccountFields(trap as never)]).toEqual([
      ...STAFF_ACCOUNT_CORE_FIELDS,
    ]);
    const narrowed = admittedStaffAccountFields({
      signed: true,
      dataClasses: [
        {
          data_class: STAFF_ACCOUNT_DATA_CLASS,
          admitted_fields: [1, 'not-a-field'],
        },
      ],
    } as never);
    expect(narrowed.size).toBe(0);
  });

  it('returns null when the profile source throws and binds the module profile', () => {
    bindStaffV1ProfileSource(() => {
      throw new Error('down');
    });
    expect(currentStaffProfile()).toBeNull();
    const binder = new StaffV1DataClassProfileBinder({ signed: true } as never);
    binder.onModuleInit();
    expect(currentStaffProfile()).toMatchObject({ signed: true });
    new StaffV1DataClassProfileBinder(undefined).onModuleInit();
    expect(currentStaffProfile()).toBeNull();
  });
});
