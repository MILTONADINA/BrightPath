import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import {
  UpdateFeeStructureDto,
  UpdateInvoiceDto,
  InitiateMpesaPaymentDto,
} from './financial-misc.dto';

describe('Financial misc DTOs', () => {
  describe('UpdateFeeStructureDto', () => {
    it('should pass validation with valid optional fields', async () => {
      const dto = plainToInstance(UpdateFeeStructureDto, {
        name: 'Tuition Fee - Term 2',
        amount: 30000,
      });
      const errors = await validate(dto);
      expect(errors).toHaveLength(0);
    });

    it('should pass validation when all fields are omitted (all optional)', async () => {
      const dto = plainToInstance(UpdateFeeStructureDto, {});
      const errors = await validate(dto);
      expect(errors).toHaveLength(0);
    });

    it('should fail validation when academic_year_id is not a UUID', async () => {
      const dto = plainToInstance(UpdateFeeStructureDto, {
        academic_year_id: 'not-a-uuid',
      });
      const errors = await validate(dto);
      expect(errors.length).toBeGreaterThan(0);
      expect(errors[0].property).toBe('academic_year_id');
    });

    it('should fail validation when amount is not a number', async () => {
      const dto = plainToInstance(UpdateFeeStructureDto, {
        amount: 'not-a-number',
      });
      const errors = await validate(dto);
      expect(errors.length).toBeGreaterThan(0);
      expect(errors[0].property).toBe('amount');
    });
  });

  describe('UpdateInvoiceDto', () => {
    it('should pass validation with valid fields', async () => {
      const dto = plainToInstance(UpdateInvoiceDto, {
        status: 'paid',
        paid_amount: 15000,
        notes: 'Paid via M-Pesa',
      });
      const errors = await validate(dto);
      expect(errors).toHaveLength(0);
    });

    it('should pass validation with empty body (all optional)', async () => {
      const dto = plainToInstance(UpdateInvoiceDto, {});
      const errors = await validate(dto);
      expect(errors).toHaveLength(0);
    });

    it('should fail when paid_amount is not a number', async () => {
      const dto = plainToInstance(UpdateInvoiceDto, {
        paid_amount: 'fifteen',
      });
      const errors = await validate(dto);
      expect(errors.length).toBeGreaterThan(0);
      expect(errors[0].property).toBe('paid_amount');
    });
  });

  describe('InitiateMpesaPaymentDto', () => {
    it('should pass validation with all required fields', async () => {
      const dto = plainToInstance(InitiateMpesaPaymentDto, {
        invoice_id: 'c1d2e3f4-a5b6-7890-abcd-ef1234567890',
        phone_number: '+254712345678',
        amount: 5000,
      });
      const errors = await validate(dto);
      expect(errors).toHaveLength(0);
    });

    it('should fail when invoice_id is missing', async () => {
      const dto = plainToInstance(InitiateMpesaPaymentDto, {
        phone_number: '+254712345678',
        amount: 5000,
      });
      const errors = await validate(dto);
      const invoiceError = errors.find((e) => e.property === 'invoice_id');
      expect(invoiceError).toBeDefined();
    });

    it('should fail when invoice_id is not a valid UUID', async () => {
      const dto = plainToInstance(InitiateMpesaPaymentDto, {
        invoice_id: 'bad-uuid',
        phone_number: '+254712345678',
        amount: 5000,
      });
      const errors = await validate(dto);
      const invoiceError = errors.find((e) => e.property === 'invoice_id');
      expect(invoiceError).toBeDefined();
    });

    it('should fail when phone_number is missing', async () => {
      const dto = plainToInstance(InitiateMpesaPaymentDto, {
        invoice_id: 'c1d2e3f4-a5b6-7890-abcd-ef1234567890',
        amount: 5000,
      });
      const errors = await validate(dto);
      const phoneError = errors.find((e) => e.property === 'phone_number');
      expect(phoneError).toBeDefined();
    });

    it('should fail when amount is missing', async () => {
      const dto = plainToInstance(InitiateMpesaPaymentDto, {
        invoice_id: 'c1d2e3f4-a5b6-7890-abcd-ef1234567890',
        phone_number: '+254712345678',
      });
      const errors = await validate(dto);
      const amountError = errors.find((e) => e.property === 'amount');
      expect(amountError).toBeDefined();
    });

    it('should fail when amount is not a number', async () => {
      const dto = plainToInstance(InitiateMpesaPaymentDto, {
        invoice_id: 'c1d2e3f4-a5b6-7890-abcd-ef1234567890',
        phone_number: '+254712345678',
        amount: 'five thousand',
      });
      const errors = await validate(dto);
      const amountError = errors.find((e) => e.property === 'amount');
      expect(amountError).toBeDefined();
    });
  });
});
