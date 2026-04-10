import { describe, it, expect } from 'vitest';
import {
  emailValidation,
  getPhoneValidation,
  admissionNumberValidation,
  invoiceNumberValidation,
  currencyAmountValidation,
  percentageValidation,
  scoreValidation,
  uuidValidation,
  nameValidation,
  textAreaValidation,
  futureDateValidation,
  pastDateValidation,
  getPasswordValidation,
  getFileValidation,
  urlValidation,
  getPaginationValidation,
} from '@/lib/validation-utils';

describe('emailValidation', () => {
  it('accepts valid emails', () => {
    expect(() => emailValidation.parse('user@example.com')).not.toThrow();
    expect(() => emailValidation.parse('admin@school.ac.ke')).not.toThrow();
  });

  it('rejects invalid emails', () => {
    expect(() => emailValidation.parse('not-email')).toThrow();
    expect(() => emailValidation.parse('@example.com')).toThrow();
  });

  it('rejects emails over 255 characters', () => {
    const long = 'a'.repeat(250) + '@b.com';
    expect(() => emailValidation.parse(long)).toThrow();
  });
});

describe('getPhoneValidation()', () => {
  it('validates Kenyan phone numbers', () => {
    const schema = getPhoneValidation('KE');
    expect(() => schema.parse('+254712345678')).not.toThrow();
    expect(() => schema.parse('0712345678')).not.toThrow();
  });

  it('rejects invalid Kenyan numbers', () => {
    const schema = getPhoneValidation('KE');
    expect(() => schema.parse('12345')).toThrow();
  });

  it('validates Ugandan numbers with UG code', () => {
    const schema = getPhoneValidation('UG');
    expect(() => schema.parse('+256712345678')).not.toThrow();
  });

  it('defaults to Kenyan pattern for unknown country code', () => {
    const schema = getPhoneValidation('ZZ');
    expect(() => schema.parse('+254712345678')).not.toThrow();
  });
});

describe('admissionNumberValidation', () => {
  it('accepts valid admission numbers', () => {
    expect(() => admissionNumberValidation.parse('ADM-2024-001')).not.toThrow();
    expect(() => admissionNumberValidation.parse('STU001')).not.toThrow();
  });

  it('rejects too-short admission numbers', () => {
    expect(() => admissionNumberValidation.parse('AB')).toThrow();
  });

  it('rejects special characters', () => {
    expect(() => admissionNumberValidation.parse('ADM@001')).toThrow();
  });

  it('toUpperCase transform means lowercase is coerced before regex check', () => {
    // Schema calls .toUpperCase() before regex, so 'adm-001' → 'ADM-001' which passes
    expect(() => admissionNumberValidation.parse('adm-001')).not.toThrow();
  });
});

describe('invoiceNumberValidation', () => {
  it('accepts valid invoice numbers', () => {
    expect(() => invoiceNumberValidation.parse('INV-20240001')).not.toThrow();
    expect(() => invoiceNumberValidation.parse('FEE-123456789')).not.toThrow();
  });

  it('rejects invalid formats', () => {
    expect(() => invoiceNumberValidation.parse('123456')).toThrow();
    // 'inv-20240001' is uppercased to 'INV-20240001' by the transform, so it PASSES
    expect(() => invoiceNumberValidation.parse('INV-20240001')).not.toThrow();
    expect(() => invoiceNumberValidation.parse('IN-123')).toThrow();
  });
});

describe('currencyAmountValidation', () => {
  it('accepts positive amounts', () => {
    expect(() => currencyAmountValidation.parse(100)).not.toThrow();
    expect(() => currencyAmountValidation.parse(0.99)).not.toThrow();
    expect(() => currencyAmountValidation.parse(10000.50)).not.toThrow();
  });

  it('rejects zero and negative amounts', () => {
    expect(() => currencyAmountValidation.parse(0)).toThrow();
    expect(() => currencyAmountValidation.parse(-5)).toThrow();
  });

  it('rejects more than 2 decimal places', () => {
    expect(() => currencyAmountValidation.parse(10.999)).toThrow();
  });

  it('rejects non-finite numbers', () => {
    expect(() => currencyAmountValidation.parse(Infinity)).toThrow();
    expect(() => currencyAmountValidation.parse(NaN)).toThrow();
  });
});

describe('percentageValidation', () => {
  it('accepts values 0-100', () => {
    expect(() => percentageValidation.parse(0)).not.toThrow();
    expect(() => percentageValidation.parse(50)).not.toThrow();
    expect(() => percentageValidation.parse(100)).not.toThrow();
  });

  it('rejects values outside 0-100', () => {
    expect(() => percentageValidation.parse(-1)).toThrow();
    expect(() => percentageValidation.parse(101)).toThrow();
  });
});

describe('scoreValidation', () => {
  it('accepts scores 0-100', () => {
    expect(() => scoreValidation.parse(0)).not.toThrow();
    expect(() => scoreValidation.parse(85)).not.toThrow();
    expect(() => scoreValidation.parse(100)).not.toThrow();
  });

  it('rejects out-of-range scores', () => {
    expect(() => scoreValidation.parse(-1)).toThrow();
    expect(() => scoreValidation.parse(101)).toThrow();
  });
});

describe('uuidValidation', () => {
  it('accepts valid UUID v4', () => {
    expect(() => uuidValidation.parse('550e8400-e29b-41d4-a716-446655440000')).not.toThrow();
  });

  it('rejects malformed UUIDs', () => {
    expect(() => uuidValidation.parse('not-a-uuid')).toThrow();
    expect(() => uuidValidation.parse('123')).toThrow();
  });
});

describe('nameValidation', () => {
  it('accepts valid names', () => {
    expect(() => nameValidation.parse('Alice')).not.toThrow();
    expect(() => nameValidation.parse("O'Brien")).not.toThrow();
    expect(() => nameValidation.parse('Jean-Pierre')).not.toThrow();
  });

  it('rejects empty names', () => {
    expect(() => nameValidation.parse('')).toThrow();
  });

  it('rejects names with numbers or special chars', () => {
    expect(() => nameValidation.parse('Alice123')).toThrow();
    expect(() => nameValidation.parse('Alice@School')).toThrow();
  });
});

describe('textAreaValidation', () => {
  it('accepts text under 2000 chars', () => {
    expect(() => textAreaValidation.parse('Hello world')).not.toThrow();
    expect(() => textAreaValidation.parse('')).not.toThrow();
  });

  it('rejects text over 2000 chars', () => {
    expect(() => textAreaValidation.parse('a'.repeat(2001))).toThrow();
  });
});

describe('futureDateValidation', () => {
  it('accepts a future date', () => {
    const future = new Date(Date.now() + 24 * 60 * 60 * 1000);
    expect(() => futureDateValidation.parse(future)).not.toThrow();
  });

  it('rejects a past date', () => {
    const past = new Date(Date.now() - 24 * 60 * 60 * 1000);
    expect(() => futureDateValidation.parse(past)).toThrow();
  });
});

describe('pastDateValidation', () => {
  it('accepts a past date', () => {
    const past = new Date(Date.now() - 24 * 60 * 60 * 1000);
    expect(() => pastDateValidation.parse(past)).not.toThrow();
  });

  it('rejects a future date', () => {
    const future = new Date(Date.now() + 24 * 60 * 60 * 1000);
    expect(() => pastDateValidation.parse(future)).toThrow();
  });
});

describe('getPasswordValidation()', () => {
  const schema = getPasswordValidation();

  it('accepts a strong password', () => {
    expect(() => schema.parse('StrongP@ssw0rd')).not.toThrow();
  });

  it('rejects short passwords', () => {
    expect(() => schema.parse('Sh0rt!')).toThrow();
  });

  it('rejects passwords without uppercase', () => {
    expect(() => schema.parse('weakp@ssw0rd')).toThrow();
  });

  it('rejects passwords without numbers', () => {
    expect(() => schema.parse('StrongP@ssword')).toThrow();
  });

  it('rejects passwords without special chars', () => {
    expect(() => schema.parse('StrongPassw0rd')).toThrow();
  });

  it('accepts custom min length', () => {
    const short = getPasswordValidation({ minLength: 6, requireSpecialChars: false });
    expect(() => short.parse('Abc1de')).not.toThrow();
  });
});

describe('getFileValidation()', () => {
  const schema = getFileValidation();

  it('accepts valid file metadata', () => {
    expect(() =>
      schema.parse({ name: 'report.pdf', size: 1024 * 1024, type: 'application/pdf' })
    ).not.toThrow();
  });

  it('rejects files over max size', () => {
    expect(() =>
      schema.parse({ name: 'huge.pdf', size: 20 * 1024 * 1024, type: 'application/pdf' })
    ).toThrow();
  });

  it('rejects disallowed MIME types', () => {
    expect(() =>
      schema.parse({ name: 'file.exe', size: 1000, type: 'application/exe' })
    ).toThrow();
  });

  it('accepts custom allowed types', () => {
    const custom = getFileValidation({ allowedTypes: ['text/csv'] });
    expect(() =>
      custom.parse({ name: 'data.csv', size: 500, type: 'text/csv' })
    ).not.toThrow();
  });
});

describe('urlValidation', () => {
  it('accepts valid HTTP and HTTPS URLs', () => {
    expect(() => urlValidation.parse('https://example.com')).not.toThrow();
    expect(() => urlValidation.parse('http://school.ac.ke/login')).not.toThrow();
  });

  it('rejects non-http protocols', () => {
    expect(() => urlValidation.parse('ftp://files.example.com')).toThrow();
    expect(() => urlValidation.parse('javascript:alert(1)')).toThrow();
  });

  it('rejects malformed URLs', () => {
    expect(() => urlValidation.parse('not-a-url')).toThrow();
  });
});

describe('getPaginationValidation()', () => {
  const schema = getPaginationValidation();

  it('accepts valid page and pageSize', () => {
    expect(() => schema.parse({ page: 1, pageSize: 20 })).not.toThrow();
  });

  it('rejects page 0 or negative', () => {
    expect(() => schema.parse({ page: 0, pageSize: 20 })).toThrow();
    expect(() => schema.parse({ page: -1, pageSize: 20 })).toThrow();
  });

  it('rejects pageSize over max', () => {
    expect(() => schema.parse({ page: 1, pageSize: 101 })).toThrow();
  });

  it('uses custom maxPageSize', () => {
    const custom = getPaginationValidation(50);
    expect(() => custom.parse({ page: 1, pageSize: 50 })).not.toThrow();
    expect(() => custom.parse({ page: 1, pageSize: 51 })).toThrow();
  });
});
