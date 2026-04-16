import { prodConsole } from "@/lib/production-logger";
import type { StoreName } from "./constants";

export function setInStore<T extends { id: string }>(
  db: IDBDatabase,
  storeName: StoreName,
  value: T
): Promise<void> {
  return new Promise((resolve, reject) => {
    const transaction = db.transaction([storeName], "readwrite");
    const store = transaction.objectStore(storeName);

    // Add metadata
    const dataWithMetadata = {
      ...value,
      updated_at: new Date().toISOString(),
      synced: false,
    };

    const request = store.put(dataWithMetadata);

    request.onsuccess = () => resolve();
    request.onerror = () => {
      prodConsole.error(`Failed to set in ${storeName}:`, request.error);
      reject(request.error);
    };
  });
}

export function setManyInStore<T extends { id: string }>(
  db: IDBDatabase,
  storeName: StoreName,
  values: T[]
): Promise<void> {
  return new Promise((resolve, reject) => {
    if (values.length === 0) {
      resolve();
      return;
    }
    const transaction = db.transaction([storeName], "readwrite");
    const store = transaction.objectStore(storeName);

    let completedCount = 0;
    let hasError = false;

    values.forEach((value) => {
      const dataWithMetadata = {
        ...value,
        updated_at: new Date().toISOString(),
        synced: false,
      };

      const request = store.put(dataWithMetadata);

      request.onsuccess = () => {
        completedCount++;
        if (completedCount === values.length && !hasError) {
          resolve();
        }
      };

      request.onerror = () => {
        if (!hasError) {
          hasError = true;
          prodConsole.error(`Failed to set many in ${storeName}:`, request.error);
          reject(request.error);
        }
      };
    });
  });
}

export function deleteFromStore(
  db: IDBDatabase,
  storeName: StoreName,
  key: string
): Promise<void> {
  return new Promise((resolve, reject) => {
    const transaction = db.transaction([storeName], "readwrite");
    const store = transaction.objectStore(storeName);
    const request = store.delete(key);

    request.onsuccess = () => resolve();
    request.onerror = () => {
      prodConsole.error(`Failed to delete ${key} from ${storeName}:`, request.error);
      reject(request.error);
    };
  });
}

export function clearStoreData(
  db: IDBDatabase,
  storeName: StoreName
): Promise<void> {
  return new Promise((resolve, reject) => {
    const transaction = db.transaction([storeName], "readwrite");
    const store = transaction.objectStore(storeName);
    const request = store.clear();

    request.onsuccess = () => {
      prodConsole.log(`Cleared store: ${storeName}`);
      resolve();
    };
    request.onerror = () => {
      prodConsole.error(`Failed to clear ${storeName}:`, request.error);
      reject(request.error);
    };
  });
}

export function markSyncedInStore(
  db: IDBDatabase,
  storeName: StoreName,
  ids: string[]
): Promise<void> {
  return new Promise((resolve, reject) => {
    if (ids.length === 0) {
      resolve();
      return;
    }
    const transaction = db.transaction([storeName], "readwrite");
    const store = transaction.objectStore(storeName);

    let completedCount = 0;
    let hasError = false;

    ids.forEach((id) => {
      const getRequest = store.get(id);

      getRequest.onsuccess = () => {
        const data = getRequest.result;
        if (data) {
          data.synced = true;
          data.synced_at = new Date().toISOString();

          const putRequest = store.put(data);

          putRequest.onsuccess = () => {
            completedCount++;
            if (completedCount === ids.length && !hasError) {
              resolve();
            }
          };

          putRequest.onerror = () => {
            if (!hasError) {
              hasError = true;
              reject(putRequest.error);
            }
          };
        } else {
          completedCount++;
          if (completedCount === ids.length && !hasError) {
            resolve();
          }
        }
      };

      getRequest.onerror = () => {
        if (!hasError) {
          hasError = true;
          reject(getRequest.error);
        }
      };
    });
  });
}
