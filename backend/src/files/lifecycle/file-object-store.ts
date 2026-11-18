import { Injectable, Logger } from '@nestjs/common';
import { createHash } from 'crypto';
import { SupabaseService } from '../../supabase/supabase.service';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import { FILE_QUARANTINE_BUCKET } from './file-lifecycle-policy';
import { FILE_SIGNATURE_HEAD_BYTES } from './file-signature.helper';

/**
 * One-purpose transfer capability. It is a CREDENTIAL (FR-007): returned once
 * in the response body, never written to the database, a log line, an audit
 * row or an error detail.
 */
export interface FileTransferCapability {
  url: string;
  expires_at: Date;
}

/** What the server observed about the stored bytes. */
export interface StoredObjectInspection {
  bytes: number;
  sha256: string;
  head: Uint8Array;
}

export const FILE_OBJECT_STORE = Symbol('FILE_OBJECT_STORE');

/** Storage boundary for the lifecycle; the server alone chooses `path`. */
export interface FileObjectStore {
  issueUploadCapability(
    path: string,
    expiresAt: Date,
  ): Promise<FileTransferCapability>;
  /** Null when no object exists at the path; reads at most `maxBytes + 1`. */
  inspect(path: string, maxBytes: number): Promise<StoredObjectInspection | null>;
}

@Injectable()
export class SupabaseFileObjectStore implements FileObjectStore {
  private readonly logger = new Logger(SupabaseFileObjectStore.name);

  constructor(private readonly supabase: SupabaseService) {}

  async issueUploadCapability(
    path: string,
    expiresAt: Date,
  ): Promise<FileTransferCapability> {
    const { data, error } = await this.supabase
      .getClient()
      .storage.from(FILE_QUARANTINE_BUCKET)
      .createSignedUploadUrl(path, { upsert: false });
    if (error || !data?.signedUrl) {
      // Never log the path or URL: either would identify the capability.
      this.logger.error('Quarantine capability issuance failed');
      throw new DomainException(
        ErrorCode.INTERNAL_ERROR,
        'The transfer capability could not be issued. Reacquire it.',
      );
    }
    return { url: data.signedUrl, expires_at: expiresAt };
  }

  async inspect(
    path: string,
    maxBytes: number,
  ): Promise<StoredObjectInspection | null> {
    const { data, error } = await this.supabase
      .getClient()
      .storage.from(FILE_QUARANTINE_BUCKET)
      .download(path);
    if (error || !data) return null;
    if (typeof data.size === 'number' && data.size > maxBytes) {
      return { bytes: data.size, sha256: '', head: new Uint8Array() };
    }
    const buffer = Buffer.from(await data.arrayBuffer());
    return {
      bytes: buffer.byteLength,
      sha256: createHash('sha256').update(buffer).digest('hex'),
      head: new Uint8Array(
        buffer.subarray(0, Math.min(buffer.byteLength, FILE_SIGNATURE_HEAD_BYTES)),
      ),
    };
  }
}
