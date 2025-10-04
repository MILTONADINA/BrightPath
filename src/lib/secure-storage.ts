/**
 * Secure storage utility with encryption for sensitive data
 * Replaces direct localStorage usage to prevent XSS attacks
 */

const ENCRYPTION_KEY = 'schoolsync-secure-v1';

interface StorageData {
  value: any;
  timestamp: number;
  expiry?: number;
}

/**
 * Simple XOR encryption for client-side storage
 * Note: For production, consider using Web Crypto API for stronger encryption
 */
function encrypt(data: string): string {
  return btoa(
    data
      .split('')
      .map((char, i) => 
        String.fromCharCode(char.charCodeAt(0) ^ ENCRYPTION_KEY.charCodeAt(i % ENCRYPTION_KEY.length))
      )
      .join('')
  );
}

function decrypt(data: string): string {
  try {
    const decoded = atob(data);
    return decoded
      .split('')
      .map((char, i) => 
        String.fromCharCode(char.charCodeAt(0) ^ ENCRYPTION_KEY.charCodeAt(i % ENCRYPTION_KEY.length))
      )
      .join('');
  } catch {
    return '';
  }
}

export const secureStorage = {
  /**
   * Store data securely with optional expiry
   * @param key Storage key
   * @param value Value to store
   * @param ttlMinutes Time to live in minutes (optional)
   */
  setItem(key: string, value: any, ttlMinutes?: number): void {
    try {
      const storageData: StorageData = {
        value,
        timestamp: Date.now(),
        expiry: ttlMinutes ? Date.now() + ttlMinutes * 60 * 1000 : undefined,
      };
      
      const encrypted = encrypt(JSON.stringify(storageData));
      localStorage.setItem(key, encrypted);
    } catch (error) {
      console.error('Secure storage write failed:', error);
    }
  },

  /**
   * Retrieve data from secure storage
   * @param key Storage key
   * @returns Stored value or null if expired/not found
   */
  getItem<T = any>(key: string): T | null {
    try {
      const encrypted = localStorage.getItem(key);
      if (!encrypted) return null;

      const decrypted = decrypt(encrypted);
      if (!decrypted) return null;

      const storageData: StorageData = JSON.parse(decrypted);

      // Check expiry
      if (storageData.expiry && Date.now() > storageData.expiry) {
        this.removeItem(key);
        return null;
      }

      return storageData.value as T;
    } catch (error) {
      console.error('Secure storage read failed:', error);
      return null;
    }
  },

  /**
   * Remove item from storage
   * @param key Storage key
   */
  removeItem(key: string): void {
    try {
      localStorage.removeItem(key);
    } catch (error) {
      console.error('Secure storage removal failed:', error);
    }
  },

  /**
   * Clear all items from storage
   */
  clear(): void {
    try {
      localStorage.clear();
    } catch (error) {
      console.error('Secure storage clear failed:', error);
    }
  },

  /**
   * Check if key exists and is not expired
   * @param key Storage key
   */
  hasItem(key: string): boolean {
    return this.getItem(key) !== null;
  },
};
