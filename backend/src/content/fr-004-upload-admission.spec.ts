import { InternalServerErrorException, Logger } from '@nestjs/common';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { StorageBucket } from '../common/storage-object';
import {
  admissionColumns,
  admitUpload,
  deriveSafeName,
  NON_RENDERING_MIME,
  putQuarantinedObject,
  quarantinedException,
  safeDisposition,
} from './documents-upload-admission.helper';

/**
 * Feature 79 FR-004 (BP-BLUEPRINT-0422-001) and US-79.1: uploads are admitted
 * by DETECTED type, mislabeled executables / script-capable markup / label
 * mismatches are quarantined (never published or served inline), empty or
 * unrecognised content is rejected, names and dispositions are safe, and the
 * file.quarantined / file.rejected signals carry no payload.
 */

const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00]);
const PE = Buffer.from([0x4d, 0x5a, 0x90, 0x00, 0x03]);
const ELF = Buffer.from([0x7f, 0x45, 0x4c, 0x46, 0x02]);
const SVG = Buffer.from('<svg onload=alert(1)>');

const file = (
  mimetype: string,
  buffer: Buffer,
  originalname = 'photo.png',
) => ({
  originalname,
  mimetype,
  buffer,
});

function bucketDouble(error: { message: string } | null = null) {
  const calls = {
    upload: jest.fn().mockResolvedValue({ error }),
    getPublicUrl: jest.fn(),
    createSignedUrl: jest.fn(),
    remove: jest.fn(),
  };
  return { calls, bucket: calls as unknown as StorageBucket };
}

describe('FR-004 upload admission by detected type', () => {
  let warn: jest.SpyInstance;
  beforeEach(() => {
    warn = jest
      .spyOn(Logger.prototype, 'warn')
      .mockImplementation(() => undefined);
  });
  afterEach(() => warn.mockRestore());

  it('admits a label that agrees with the detected type and stores the detected type', () => {
    const a = admitUpload(file('image/png; charset=binary', PNG));
    expect(a).toMatchObject({
      lifecycleState: null,
      quarantineReason: null,
      detectedMime: 'image/png',
      storedMime: 'image/png',
      declaredMime: 'image/png',
      safeName: 'photo.png',
      disposition: `attachment; filename="photo.png"; filename*=UTF-8''photo.png`,
    });
    expect(a.contentDigest).toMatch(/^[0-9a-f]{64}$/);
    expect(warn).not.toHaveBeenCalled();
  });

  it.each([
    ['image/png', PE, 'executable_content', 'application/x-msdownload'],
    ['image/jpeg', ELF, 'executable_content', 'application/x-elf'],
    ['image/png', SVG, 'script_capable_markup', 'text/html'],
    ['image/jpeg', PNG, 'type_mismatch', 'image/png'],
    ['', PNG, 'type_mismatch', 'image/png'],
  ])(
    'quarantines label %p over detected bytes (%#) as the non-rendering type',
    (label, bytes, reason, detected) => {
      const a = admitUpload(file(label, bytes));
      expect(a).toMatchObject({
        lifecycleState: 'quarantined',
        quarantineReason: reason,
        detectedMime: detected,
        storedMime: NON_RENDERING_MIME,
        declaredMime: NON_RENDERING_MIME,
      });
      expect(a.disposition.startsWith('attachment;')).toBe(true);
    },
  );

  it.each([
    [Buffer.alloc(0), 'empty'],
    [Buffer.from([0x00, 0x01, 0x02, 0x03]), 'unknown_type'],
  ])(
    'rejects %#: 415 and a payload-free file.rejected signal',
    (bytes, reason) => {
      let err: DomainException | undefined;
      try {
        admitUpload(file('application/pdf', bytes, 'secret-learner.pdf'));
      } catch (e) {
        err = e as DomainException;
      }
      expect(err).toBeInstanceOf(DomainException);
      expect(err?.getStatus()).toBe(415);
      expect(err?.code).toBe(ErrorCode.SECURITY_CONTENT_TYPE_UNSUPPORTED);
      expect(warn).toHaveBeenCalledTimes(1);
      const logged = JSON.parse(warn.mock.calls[0][0] as string);
      expect(logged).toEqual({ event: 'file.rejected', reason });
      expect(JSON.stringify(err?.getResponse())).not.toContain(
        'secret-learner',
      );
    },
  );

  it.each([
    ['../../etc/passwd', 'passwd'],
    ['C:\\Users\\x\\report.pdf', 'report.pdf'],
    ['invoice.pdf.exe', 'invoice_pdf.exe'],
    ['evil\u202Egnp.exe', 'evilgnp.exe'],
    ['a\r\nSet-Cookie: x.png', 'aSet-Cookie__x.png'],
    ['my report!.pdf', 'my_report_.pdf'],
    ['.htaccess', 'htaccess'],
    ['...', 'file'],
    ['', 'file'],
    [undefined, 'file'],
  ])('derives a safe name from %p', (raw, expected) => {
    expect(deriveSafeName(raw)).toBe(expected);
  });

  it('caps the safe name at 200 characters', () => {
    expect(deriveSafeName(`${'a'.repeat(300)}.pdf`)).toHaveLength(200);
  });

  it('builds a quoted attachment disposition, never inline', () => {
    expect(safeDisposition('x.pdf')).toBe(
      `attachment; filename="x.pdf"; filename*=UTF-8''x.pdf`,
    );
  });
});

describe('US-79.1 quarantined uploads are never published or served inline', () => {
  let warn: jest.SpyInstance;
  beforeEach(() => {
    warn = jest
      .spyOn(Logger.prototype, 'warn')
      .mockImplementation(() => undefined);
  });
  afterEach(() => warn.mockRestore());

  it('writes quarantined bytes only under a server-minted quarantine key as octet-stream', async () => {
    const { calls, bucket } = bucketDouble();
    const path = await putQuarantinedObject(bucket, 't1', PE);
    expect(path).toMatch(/^t1\/quarantine\/[0-9a-f-]{36}$/);
    expect(calls.upload).toHaveBeenCalledWith(path, PE, {
      contentType: NON_RENDERING_MIME,
      upsert: false,
    });
    expect(calls.getPublicUrl).not.toHaveBeenCalled();
    expect(calls.createSignedUrl).not.toHaveBeenCalled();
  });

  it('fails closed with 500 and no path in the log when the quarantine write fails', async () => {
    const { bucket } = bucketDouble({ message: 'down' });
    await expect(putQuarantinedObject(bucket, 't1', PE)).rejects.toBeInstanceOf(
      InternalServerErrorException,
    );
    expect(String(warn.mock.calls[0][0])).not.toContain('t1');
  });

  it('answers 409 FILE_NOT_USABLE with a payload-free file.quarantined signal', () => {
    const a = admitUpload(file('image/png', PE, 'learner-id-card.png'));
    const err = quarantinedException(a);
    expect(err.getStatus()).toBe(409);
    expect(err.code).toBe(ErrorCode.SECURITY_FILE_NOT_USABLE);
    expect(err.getResponse()).toMatchObject({
      message: 'Awaiting safety check',
      details: { lifecycle_state: 'quarantined' },
    });
    const last = warn.mock.calls[warn.mock.calls.length - 1];
    const logged = JSON.parse(last[0] as string);
    expect(logged).toEqual({
      event: 'file.quarantined',
      reason: 'executable_content',
    });
    expect(JSON.stringify(err.getResponse())).not.toContain('learner');
  });

  it('records the detected type beside the label and an inert lifecycle', () => {
    expect(admissionColumns(admitUpload(file('image/png', PE)))).toMatchObject({
      lifecycle_state: 'quarantined',
      detected_mime: 'application/x-msdownload',
      file_type: NON_RENDERING_MIME,
      safe_name: 'photo.png',
      file_name: 'photo.png',
    });
    expect(admissionColumns(admitUpload(file('image/png', PNG)))).toMatchObject(
      {
        lifecycle_state: null,
        detected_mime: 'image/png',
        file_type: 'image/png',
      },
    );
  });
});
