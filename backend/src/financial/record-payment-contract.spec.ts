import { ValidationPipe } from '@nestjs/common';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { CreatePaymentDto } from '../finance/dto/create-payment.dto';
import { RecordPaymentDto } from './financial.controller';

const TRANSACTION_PAYLOAD = {
  student_id: '11111111-1111-4111-8111-111111111111',
  amount: 1250.5,
  payment_method: 'mpesa',
  payment_date: '2026-08-15',
  transaction_reference: 'TXN-CONTRACT-1',
};

describe('recordPayment generated-client contract', () => {
  const pipe = new ValidationPipe({
    transform: true,
    whitelist: true,
    forbidNonWhitelisted: true,
  });

  it('binds the two payment paths to their distinct controllers and DTOs', () => {
    const document = JSON.parse(
      readFileSync(resolve(process.cwd(), 'openapi.json'), 'utf8'),
    ) as {
      paths: Record<
        string,
        {
          post?: {
            operationId?: string;
            requestBody?: {
              content?: Record<string, { schema?: unknown }>;
            };
          };
        }
      >;
    };

    expect(document.paths['/api/v1/financial/payments'].post).toMatchObject({
      operationId: 'FinancialController_recordPayment',
      requestBody: {
        content: {
          'application/json': {
            schema: { $ref: '#/components/schemas/RecordPaymentDto' },
          },
        },
      },
    });
    expect(document.paths['/api/v1/finance/payments'].post).toMatchObject({
      operationId: 'FinancePaymentsController_createPayment',
      requestBody: {
        content: {
          'application/json': {
            schema: { $ref: '#/components/schemas/CreatePaymentDto' },
          },
        },
      },
    });
  });

  it('accepts transaction_reference only at FinancialController.recordPayment', async () => {
    await expect(
      pipe.transform(TRANSACTION_PAYLOAD, {
        type: 'body',
        metatype: RecordPaymentDto,
      }),
    ).resolves.toEqual(TRANSACTION_PAYLOAD);
    await expect(
      pipe.transform(TRANSACTION_PAYLOAD, {
        type: 'body',
        metatype: CreatePaymentDto,
      }),
    ).rejects.toMatchObject({ status: 400 });
  });
});
