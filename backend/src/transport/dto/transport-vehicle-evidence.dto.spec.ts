import 'reflect-metadata';
import { BadRequestException, ValidationPipe } from '@nestjs/common';
import { CreateVehicleDto, UpdateVehicleDto } from './transport.dto';

const vehicle = {
  vehicle_registration: 'KAA 123B',
  vehicle_type: 'bus',
  capacity: 30,
  organization_id: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
  intent_id: 'a1b2c3d4-e5f6-4890-abcd-ef1234567891',
};

describe.each([
  { name: 'CreateVehicleDto', metatype: CreateVehicleDto, payload: vehicle },
  {
    name: 'UpdateVehicleDto',
    metatype: UpdateVehicleDto,
    payload: { intent_id: vehicle.intent_id },
  },
])('$name evidence validation', ({ metatype, payload }) => {
  const pipe = new ValidationPipe({
    transform: true,
    whitelist: true,
    forbidNonWhitelisted: true,
  });
  const metadata = { type: 'body' as const, metatype };

  it('rejects explicit null evidence before it reaches the writer', async () => {
    await expect(
      pipe.transform({ ...payload, evidence: null }, metadata),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('accepts omitted evidence', async () => {
    await expect(pipe.transform(payload, metadata)).resolves.toEqual(payload);
  });

  it.each([
    { name: 'undefined', evidence: undefined },
    { name: 'empty', evidence: [] },
    {
      name: 'populated',
      evidence: [{ kind: 'capacity', reference: 'plate-30' }],
    },
  ])('accepts $name evidence', async ({ evidence }) => {
    const input = { ...payload, evidence };
    await expect(pipe.transform(input, metadata)).resolves.toEqual(input);
  });
});
