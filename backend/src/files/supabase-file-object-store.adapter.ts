import { Injectable } from '@nestjs/common';
import { SupabaseService } from '../supabase/supabase.service';
import { signedReadLifetime } from '../storage/signed-url-lifetime.helper';
import type {
  FileObjectStorePort,
  StoredObjectVersion,
  WriteOnceOutcome,
} from './file-object-store.port';

/**
 * Supabase Storage adapter for the object-store port. All buckets are
 * private; nothing here calls getPublicUrl. Errors other than "already
 * exists" propagate so a provider outage never looks like success.
 */
@Injectable()
export class SupabaseFileObjectStoreAdapter implements FileObjectStorePort {
  constructor(private readonly supabase: SupabaseService) {}

  async readObject(
    bucket: string,
    path: string,
  ): Promise<StoredObjectVersion | null> {
    const storage = this.supabase.getClient().storage.from(bucket);
    const slash = path.lastIndexOf('/');
    const { data: listed, error: listError } = await storage.list(
      slash >= 0 ? path.substring(0, slash) : '',
      { search: path.substring(slash + 1), limit: 1 },
    );
    if (listError) throw new Error('object store list failed');
    const entry = listed?.[0];
    if (!entry) return null;
    const { data, error } = await storage.download(path);
    if (error || !data) return null;
    const meta = (entry.metadata ?? {}) as Record<string, unknown>;
    const version =
      typeof meta.eTag === 'string'
        ? meta.eTag
        : String(entry.updated_at ?? '');
    return {
      version,
      bytes: Buffer.from(await data.arrayBuffer()),
      contentType:
        typeof meta.mimetype === 'string' ? meta.mimetype : undefined,
    };
  }

  async writeOnce(
    bucket: string,
    path: string,
    bytes: Buffer,
    contentType: string,
  ): Promise<WriteOnceOutcome> {
    const { error } = await this.supabase
      .getClient()
      .storage.from(bucket)
      .upload(path, bytes, { contentType, upsert: false });
    if (!error) return 'CREATED';
    if (/exist|duplicate/i.test(error.message)) return 'EXISTS';
    throw new Error('object store write failed');
  }

  async createUploadCapability(
    bucket: string,
    path: string,
  ): Promise<{ url: string } | undefined> {
    const { data, error } = await this.supabase
      .getClient()
      .storage.from(bucket)
      .createSignedUploadUrl(path, { upsert: false });
    return error || !data ? undefined : { url: data.signedUrl };
  }

  async signRead(
    bucket: string,
    path: string,
    ttlSeconds: number,
    downloadName?: string,
  ): Promise<string | undefined> {
    const { data, error } = await this.supabase
      .getClient()
      .storage.from(bucket)
      .createSignedUrl(path, signedReadLifetime(ttlSeconds), {
        download: downloadName || true,
      });
    return error || !data?.signedUrl ? undefined : data.signedUrl;
  }
}
