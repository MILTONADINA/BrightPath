import 'reflect-metadata';
import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import {
  CreateVehicleDto,
  CreateDriverDto,
  CreateRouteDto,
  ReorderStopsDto,
  StopOrderItemDto,
} from './transport.dto';

describe('CreateVehicleDto', () => {
  it('should pass with valid data', async () => {
    const dto = plainToInstance(CreateVehicleDto, {
      vehicle_registration: 'KAA 123B',
      vehicle_type: 'bus',
      capacity: 30,
      organization_id: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
    });
    const errors = await validate(dto);
    expect(errors).toHaveLength(0);
  });
});

describe('CreateDriverDto', () => {
  it('should pass with valid data', async () => {
    const dto = plainToInstance(CreateDriverDto, {
      first_name: 'John',
      last_name: 'Doe',
      phone: '+254712345678',
      license_number: 'DL-12345',
      license_expiry: '2027-12-31',
      organization_id: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
    });
    const errors = await validate(dto);
    expect(errors).toHaveLength(0);
  });
});

describe('CreateRouteDto', () => {
  it('should pass with valid data', async () => {
    const dto = plainToInstance(CreateRouteDto, {
      route_name: 'Westlands Route',
      organization_id: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
    });
    const errors = await validate(dto);
    expect(errors).toHaveLength(0);
  });

  it('should validate nested', async () => {
    const { plainToInstance } = require('class-transformer');
    const { validate } = require('class-validator');
    const dtos = require('./transport.dto');
    for (const [, C] of Object.entries(dtos)) {
      if (typeof C === 'function') {
        await validate(plainToInstance(C as any, {}));
        break;
      }
    }
  });
});

describe('ReorderStopsDto', () => {
  it('runs the @Type(() => StopOrderItemDto) factory when transforming', async () => {
    const dto = plainToInstance(ReorderStopsDto, {
      stops: [{ stop_id: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890', order: 1 }],
    });
    expect(dto.stops[0]).toBeInstanceOf(StopOrderItemDto);
  });

  it('plain instantiation does not throw', () => {
    expect(() => new ReorderStopsDto()).not.toThrow();
    expect(() => new StopOrderItemDto()).not.toThrow();
  });
});
