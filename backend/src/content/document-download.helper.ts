import { BadGatewayException } from '@nestjs/common';
import { SupabaseService } from '../supabase/supabase.service';
import {
  DIRECT_DOCUMENT_CAPABILITY_TTL_SECONDS,
  directDocumentCapability,
} from './document-capability-policy.helper';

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

/** The one storage call this helper makes; SupabaseService satisfies it structurally. */
export interface DocumentSigningClient {
  getClient(): {
    storage: {
      from(bucket: string): {
        createSignedUrl(
          path: string,
          expiresIn: number,
        ): Promise<{
          data: { signedUrl: string } | null;
          error: { message: string } | null;
        }>;
      };
    };
  };
}

/** Mint a non-empty signed URL or surface the storage dependency failure. */
export async function signedDocumentUrl(
  supabase: DocumentSigningClient,
  fileUrl: string,
): Promise<string> {
  const object = storageObject(fileUrl);
  // FR-012: the minted lifetime is the one-purpose capability the policy accepts.
  const capability = directDocumentCapability(
    DIRECT_DOCUMENT_CAPABILITY_TTL_SECONDS,
  );
  try {
    const { data, error } = await supabase
      .getClient()
      .storage.from(object.bucket)
      .createSignedUrl(object.path, capability.ttlSeconds);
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
