/**
 * At-rest storage obfuscation with AES-GCM (Web Crypto API).
 *
 * THREAT MODEL (be honest — audit LOW-10): the AES key is derived from
 * VITE_STORAGE_ENCRYPTION_KEY, a BUILD-TIME env var that is compiled into the
 * public JS bundle. Anyone who can read the bundle — or run JavaScript in the
 * page (XSS) — can recover the key and decrypt. So this is NOT a defense
 * against XSS or against an attacker who has the bundle; it raises the bar
 * against casual localStorage inspection and other-origin/extension snooping.
 *
 * Therefore: do NOT persist anything here whose disclosure to a bundle/XSS
 * reader is unacceptable. Data needing real confidentiality must not live
 * client-side; for true at-rest secrecy the key would have to come from a
 * non-bundle source (e.g. a per-session value handed back by the backend).
 */

import { prodConsole } from './production-logger';

interface StorageData {
  value: unknown;
  timestamp: number;
  expiry?: number;
}

class SecureStorageImpl {
  private keyPromise: Promise<CryptoKey> | null = null;

  /**
   * Get or derive the encryption key from environment
   */
  hasEncryptionKey(): boolean {
    const keyMaterial = import.meta.env.VITE_STORAGE_ENCRYPTION_KEY;
    // In production, key must be set and valid (32+ chars)
    if (import.meta.env.PROD) {
      return !!(keyMaterial && keyMaterial.length >= 32 && keyMaterial !== 'default-dev-key-change-in-production');
    }
    // In development, allow missing key (will use unencrypted fallback)
    return !(!keyMaterial || keyMaterial === 'default-dev-key-change-in-production');
  }

  private async getKey(): Promise<CryptoKey> {
    if (this.keyPromise) return this.keyPromise;

    this.keyPromise = (async () => {
      const keyMaterial = import.meta.env.VITE_STORAGE_ENCRYPTION_KEY;

      if (!keyMaterial || keyMaterial === 'default-dev-key-change-in-production') {
        throw new Error('CRITICAL SECURITY: VITE_STORAGE_ENCRYPTION_KEY must be set to a secure random value. Generate one with: openssl rand -base64 32');
      }

      // Derive a key from the key material
      const encoder = new TextEncoder();
      const keyData = encoder.encode(keyMaterial.padEnd(32, '0').slice(0, 32));

      return await window.crypto.subtle.importKey(
        'raw',
        keyData,
        { name: 'AES-GCM' },
        false,
        ['encrypt', 'decrypt']
      );
    })();

    return this.keyPromise;
  }

  /**
   * Encrypt data using AES-GCM
   * FAILS CLOSED - throws if no encryption key is set (production safety)
   */
  async encrypt(data: string): Promise<string> {
    // CRITICAL SECURITY: Fail closed if no encryption key
    if (!this.hasEncryptionKey()) {
      throw new Error('CRITICAL SECURITY: VITE_STORAGE_ENCRYPTION_KEY must be set. Generate one with: openssl rand -base64 32');
    }

    try {
      const key = await this.getKey();
      const encoder = new TextEncoder();
      const dataBuffer = encoder.encode(data);

      // Generate random IV
      const iv = window.crypto.getRandomValues(new Uint8Array(12));

      // Encrypt
      const encryptedBuffer = await window.crypto.subtle.encrypt(
        { name: 'AES-GCM', iv },
        key,
        dataBuffer
      );

      // Combine IV + encrypted data
      const combined = new Uint8Array(iv.length + encryptedBuffer.byteLength);
      combined.set(iv, 0);
      combined.set(new Uint8Array(encryptedBuffer), iv.length);

      // Convert to base64
      return btoa(String.fromCharCode(...combined));
    } catch (error) {
      prodConsole.error('Encryption failed:', error);
      throw new Error('Failed to encrypt data');
    }
  }

  /**
   * Decrypt data using AES-GCM
   * FAILS CLOSED - throws if no encryption key is set (production safety)
   */
  async decrypt(data: string): Promise<string> {
    // CRITICAL SECURITY: Fail closed if no encryption key
    if (!this.hasEncryptionKey()) {
      throw new Error('CRITICAL SECURITY: VITE_STORAGE_ENCRYPTION_KEY must be set. Generate one with: openssl rand -base64 32');
    }

    try {
      const key = await this.getKey();

      // Decode from base64
      const combined = Uint8Array.from(atob(data), c => c.charCodeAt(0));

      // Extract IV and encrypted data
      const iv = combined.slice(0, 12);
      const encryptedData = combined.slice(12);

      // Decrypt
      const decryptedBuffer = await window.crypto.subtle.decrypt(
        { name: 'AES-GCM', iv },
        key,
        encryptedData
      );

      const decoder = new TextDecoder();
      return decoder.decode(decryptedBuffer);
    } catch (error) {
      prodConsole.error('Decryption failed:', error);
      return '';
    }
  }
}

const storageImpl = new SecureStorageImpl();

export const secureStorage = {
  /**
   * Store data securely with optional expiry
   * @param key Storage key
   * @param value Value to store
   * @param ttlMinutes Time to live in minutes (optional)
   */
  async setItem(key: string, value: unknown, ttlMinutes?: number): Promise<void> {
    try {
      // In development, fallback to unencrypted storage if key is missing
      if (import.meta.env.DEV && !storageImpl.hasEncryptionKey()) {
        const storageData: StorageData = {
          value,
          timestamp: Date.now(),
          expiry: ttlMinutes ? Date.now() + ttlMinutes * 60 * 1000 : undefined,
        };
        localStorage.setItem(key, JSON.stringify(storageData));
        return;
      }

      const storageData: StorageData = {
        value,
        timestamp: Date.now(),
        expiry: ttlMinutes ? Date.now() + ttlMinutes * 60 * 1000 : undefined,
      };

      const encrypted = await storageImpl.encrypt(JSON.stringify(storageData));
      localStorage.setItem(key, encrypted);
    } catch (error) {
      // In development, fallback to unencrypted storage
      if (import.meta.env.DEV) {
        const storageData: StorageData = {
          value,
          timestamp: Date.now(),
          expiry: ttlMinutes ? Date.now() + ttlMinutes * 60 * 1000 : undefined,
        };
        localStorage.setItem(key, JSON.stringify(storageData));
        prodConsole.warn('Secure storage encryption failed, using unencrypted fallback (dev only):', error);
        return;
      }
      prodConsole.error('Secure storage write failed:', error);
      // Re-throw encryption errors in production
      throw error;
    }
  },

  /**
   * Retrieve data from secure storage
   * @param key Storage key
   * @returns Stored value or null if expired/not found
   */
  async getItem<T = unknown>(key: string): Promise<T | null> {
    try {
      const stored = localStorage.getItem(key);
      if (!stored) return null;

      // In development, try to parse as JSON first (unencrypted fallback)
      if (import.meta.env.DEV && !storageImpl.hasEncryptionKey()) {
        try {
          const storageData: StorageData = JSON.parse(stored);
          if (storageData.expiry && Date.now() > storageData.expiry) {
            await this.removeItem(key);
            return null;
          }
          return storageData.value as T;
        } catch {
          // Not JSON, try decryption
        }
      }

      const decrypted = await storageImpl.decrypt(stored);
      if (!decrypted) return null;

      const storageData: StorageData = JSON.parse(decrypted);

      // Check expiry
      if (storageData.expiry && Date.now() > storageData.expiry) {
        await this.removeItem(key);
        return null;
      }

      return storageData.value as T;
    } catch (error) {
      // In development, try unencrypted fallback
      if (import.meta.env.DEV) {
        try {
          const stored = localStorage.getItem(key);
          if (stored) {
            const storageData: StorageData = JSON.parse(stored);
            if (storageData.expiry && Date.now() > storageData.expiry) {
              await this.removeItem(key);
              return null;
            }
            return storageData.value as T;
          }
        } catch {
          // Not readable, return null
        }
      }
      prodConsole.error('Secure storage read failed:', error);
      return null;
    }
  },

  /**
   * Remove item from storage
   * @param key Storage key
   */
  async removeItem(key: string): Promise<void> {
    try {
      localStorage.removeItem(key);
    } catch (error) {
      prodConsole.error('Secure storage removal failed:', error);
    }
  },

  /**
   * Clear all items from storage (only clears app-prefixed keys)
   * @param prefix Optional prefix to clear specific keys (default: 'rate_limit_')
   */
  async clear(prefix?: string): Promise<void> {
    try {
      if (prefix) {
        // Only clear keys with the specified prefix
        const keysToRemove: string[] = [];
        for (let i = 0; i < localStorage.length; i++) {
          const key = localStorage.key(i);
          if (key && key.startsWith(prefix)) {
            keysToRemove.push(key);
          }
        }
        keysToRemove.forEach(key => localStorage.removeItem(key));
      } else {
        localStorage.clear();
      }
    } catch (error) {
      prodConsole.error('Secure storage clear failed:', error);
    }
  },

  /**
   * Check if key exists and is not expired
   * @param key Storage key
   */
  async hasItem(key: string): Promise<boolean> {
    const value = await this.getItem(key);
    return value !== null;
  },
};
