import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import {
  IctDeviceCustodyCorrectionDto,
  IctDeviceListQueryDto,
  IctDeviceRegisterDto,
} from './devices/dto/ict-devices.dto';
import {
  IctIntegrationChangeApplyDto,
  IctIntegrationChangeListQueryDto,
  IctIntegrationChangeReviewDto,
} from './integration-changes/ict-integration-changes.dto';
import {
  IctServiceApprovedReferenceDto,
  IctServiceListQueryDto,
  IctServiceUpdateDto,
} from './services/ict-services.dto';

const UUID = '11111111-1111-4111-8111-111111111111';

async function errorsOn(cls: new () => object, plain: object, prop: string) {
  const errors = await validate(plainToInstance(cls, plain) as object);
  return errors.filter((e) => e.property === prop);
}

describe('ICT DTO wire transforms and nullable validation', () => {
  it('coerces query-string page limits to integers and rejects out-of-range values', async () => {
    expect(plainToInstance(IctDeviceListQueryDto, { limit: '7' }).limit).toBe(
      7,
    );
    expect(
      await errorsOn(IctDeviceListQueryDto, { limit: '500' }, 'limit'),
    ).toHaveLength(1);
    expect(
      plainToInstance(IctIntegrationChangeListQueryDto, { limit: '9' }).limit,
    ).toBe(9);
    expect(plainToInstance(IctServiceListQueryDto, { limit: '3' }).limit).toBe(
      3,
    );
    expect(
      await errorsOn(IctServiceListQueryDto, { limit: '0' }, 'limit'),
    ).toHaveLength(1);
  });

  it('coerces compare-and-set versions from strings to numbers', () => {
    expect(
      plainToInstance(IctIntegrationChangeReviewDto, { version: '4' }).version,
    ).toBe(4);
    expect(
      plainToInstance(IctIntegrationChangeApplyDto, { version: '5' }).version,
    ).toBe(5);
    expect(plainToInstance(IctServiceUpdateDto, { version: '6' }).version).toBe(
      6,
    );
  });

  it('builds a nested approved reference so the deny-by-default kind vocabulary is enforced', async () => {
    const dto = plainToInstance(IctServiceUpdateDto, {
      approved_reference: { kind: 'anything', identifier: 'ref-1' },
    });
    expect(dto.approved_reference).toBeInstanceOf(
      IctServiceApprovedReferenceDto,
    );
    const errors = await validate(dto);
    const nested = errors.find((e) => e.property === 'approved_reference');
    expect(nested?.children?.map((c) => c.property)).toContain('kind');
  });

  it('accepts an explicit null custodian but rejects a non-uuid one', async () => {
    expect(
      await errorsOn(
        IctDeviceRegisterDto,
        { custodian_id: null },
        'custodian_id',
      ),
    ).toHaveLength(0);
    expect(
      await errorsOn(
        IctDeviceRegisterDto,
        { custodian_id: 'nope' },
        'custodian_id',
      ),
    ).toHaveLength(1);
    expect(
      await errorsOn(
        IctDeviceRegisterDto,
        { custodian_id: UUID },
        'custodian_id',
      ),
    ).toHaveLength(0);
    expect(
      await errorsOn(
        IctDeviceCustodyCorrectionDto,
        { to_custodian_id: null },
        'to_custodian_id',
      ),
    ).toHaveLength(0);
    expect(
      await errorsOn(
        IctDeviceCustodyCorrectionDto,
        { to_custodian_id: 'x' },
        'to_custodian_id',
      ),
    ).toHaveLength(1);
  });
});
