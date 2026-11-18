import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHash, createHmac } from 'node:crypto';

export interface SyncLeaseTokenClaims {
  lease_id: string;
  partition_key: string;
  issued_at: Date;
  expires_at: Date;
}

/**
 * Signs the authorization lease the device keeps (FR-003). HMAC-SHA256 under a
 * key derived, with its own domain label, from the same configured server
 * secret that signs sync pull cursors (SyncPullCursorService). The token is
 * device evidence of the server-issued expiry; the server never trusts it for
 * authority and re-reads the lease row on every observation. Without a
 * configured secret no token can be signed, so no lease is issued
 * (LEASE_UNAVAILABLE) rather than an unsigned one.
 */
@Injectable()
export class SyncLeaseTokenService {
  constructor(private readonly config: ConfigService) {}

  canSign(): boolean {
    return Boolean(this.config.get<string>('EVENT_FEED_CURSOR_SECRET'));
  }

  /** Signed token, or null when no signing key is configured. */
  sign(claims: SyncLeaseTokenClaims): string | null {
    const key = this.key();
    if (!key) return null;
    const encoded = Buffer.from(
      JSON.stringify({
        v: 1,
        lid: claims.lease_id,
        pk: claims.partition_key,
        iat: claims.issued_at.toISOString(),
        exp: claims.expires_at.toISOString(),
      }),
      'utf8',
    ).toString('base64url');
    const mac = createHmac('sha256', key)
      .update(`sync-lease.v1|${encoded}`, 'utf8')
      .digest('base64url');
    return `${encoded}.${mac}`;
  }

  private key(): Buffer | null {
    const secret = this.config.get<string>('EVENT_FEED_CURSOR_SECRET');
    if (!secret) return null;
    return createHash('sha256')
      .update('brightpath:sync-authorization-lease:key:v1\0', 'utf8')
      .update(secret, 'utf8')
      .digest();
  }
}
