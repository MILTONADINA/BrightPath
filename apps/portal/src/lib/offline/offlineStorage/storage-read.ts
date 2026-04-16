import { prodConsole } from "@/lib/production-logger";
import type { StoreName } from "./constants";

export function getFromStore<T>(
  db: IDBDatabase,
  storeName: StoreName,
  key: string
): Promise<T | null> {
  return new Promise((resolve, reject) => {
    const transaction = db.transaction([storeName], "readonly");
    const store = transaction.objectStore(storeName);
    const request = store.get(key);

    request.onsuccess = () => resolve(request.result || null);
    request.onerror = () => {
      prodConsole.error(`Failed to get ${key} from ${storeName}:`, request.error);
      reject(request.error);
    };
  });
}

export function getAllFromStore<T>(
  db: IDBDatabase,
  storeName: StoreName,
  tenantId?: string
): Promise<T[]> {
  return new Promise((resolve, reject) => {
    const transaction = db.transaction([storeName], "readonly");
    const store = transaction.objectStore(storeName);

    let request: IDBRequest;

    if (tenantId) {
      const index = store.index("tenant_id");
      request = index.getAll(tenantId);
    } else {
      request = store.getAll();
    }

    request.onsuccess = () => resolve(request.result || []);
    request.onerror = () => {
      prodConsole.error(`Failed to get all from ${storeName}:`, request.error);
      reject(request.error);
    };
  });
}

export function getUnsyncedFromStore<T>(
  db: IDBDatabase,
  storeName: StoreName
): Promise<T[]> {
  return new Promise((resolve, reject) => {
    const transaction = db.transaction([storeName], "readonly");
    const store = transaction.objectStore(storeName);
    const index = store.index("synced");
    const request = index.getAll(false as unknown as IDBValidKey);

    request.onsuccess = () => resolve(request.result || []);
    request.onerror = () => {
      prodConsole.error(`Failed to get unsynced from ${storeName}:`, request.error);
      reject(request.error);
    };
  });
}
