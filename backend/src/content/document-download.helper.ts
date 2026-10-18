import { BadGatewayException } from '@nestjs/common';
import { SupabaseService } from '../supabase/supabase.service';

const SIGNED_DOWNLOAD_TTL_SECONDS = 3600;

function storageObject(fileUrl: string): { bucket: string; path: string } {
  try {
    const marker = '/object/public/';
    const index = fileUrl.indexOf(marker);
    if (index === -1) throw new Error('missing public-object marker');
    const rest = fileUrl.slice(index + marker.length);
    const slash = rest.indexOf('/');
    if (slash === -1) throw new Error('missing object path');
    const bucket = rest.slice(0, slash);
    const path = decodeURIComponent(rest.slice(slash + 1).split('?')[0]);
    if (!bucket || !path) throw new Error('empty bucket or object path');
    return { bucket, path };
  } catch {
    throw new BadGatewayException('Document storage reference is invalid');
  }
}

/** Mint a non-empty signed URL or surface the storage dependency failure. */
export async function signedDocumentUrl(
  supabase: SupabaseService,
  fileUrl: string,
): Promise<string> {
  const object = storageObject(fileUrl);
  try {
    const { data, error } = await supabase
      .getClient()
      .storage.from(object.bucket)
      .createSignedUrl(object.path, SIGNED_DOWNLOAD_TTL_SECONDS);
    if (error || !data?.signedUrl) {
      throw new Error(error?.message ?? 'provider returned no signed URL');
    }
    return data.signedUrl;
  } catch {
    throw new BadGatewayException(
      'Document download is temporarily unavailable',
    );
  }
}
