import { prodConsole } from "@/lib/production-logger";
import { QUEUE_STORE, type ConflictResolutionStrategy, type QueuedOperation } from "./types";

export function addToDB(db: IDBDatabase, queuedOp: QueuedOperation): Promise<string> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction([QUEUE_STORE], "readwrite");
    const store = tx.objectStore(QUEUE_STORE);
    const request = store.add(queuedOp);

    request.onsuccess = () => {
      prodConsole.log(`Queued operation ${queuedOp.id} for table ${queuedOp.table}`);
      resolve(queuedOp.id);
    };

    request.onerror = () => {
      prodConsole.error(`Failed to queue operation ${queuedOp.id}:`, request.error);
      reject(request.error);
    };
  });
}

export function updateStatusInDB(
  db: IDBDatabase,
  id: string,
  status: QueuedOperation["status"],
  error?: string,
  serverVersion?: unknown,
  conflictResolution?: ConflictResolutionStrategy
): Promise<void> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction([QUEUE_STORE], "readwrite");
    const store = tx.objectStore(QUEUE_STORE);
    const getRequest = store.get(id);

    getRequest.onsuccess = () => {
      const op = getRequest.result as QueuedOperation | undefined;
      if (!op) {
        reject(new Error(`Operation ${id} not found`));
        return;
      }

      op.status = status;
      if (error) op.lastError = error;
      if (serverVersion) op.serverVersion = serverVersion;
      if (conflictResolution) op.conflictResolution = conflictResolution;
      if (status === "syncing") {
        op.retries += 1;
        op.syncStartedAt = Date.now();
      } else {
        delete op.syncStartedAt;
      }

      const putRequest = store.put(op);
      putRequest.onsuccess = () => resolve();
      putRequest.onerror = () => {
        prodConsole.error(`Failed to update operation ${id}:`, putRequest.error);
        reject(putRequest.error);
      };
    };

    getRequest.onerror = () => {
      prodConsole.error(`Failed to get operation ${id}:`, getRequest.error);
      reject(getRequest.error);
    };
  });
}

export function updateOperationInDB(
  db: IDBDatabase,
  id: string,
  patch: Partial<QueuedOperation>
): Promise<void> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction([QUEUE_STORE], "readwrite");
    const store = tx.objectStore(QUEUE_STORE);
    const getRequest = store.get(id);

    getRequest.onsuccess = () => {
      const op = getRequest.result as QueuedOperation | undefined;
      if (!op) {
        reject(new Error(`Operation ${id} not found`));
        return;
      }

      // Merge the patch but never let it change the primary key.
      const updated: QueuedOperation = { ...op, ...patch, id: op.id };

      const putRequest = store.put(updated);
      putRequest.onsuccess = () => resolve();
      putRequest.onerror = () => {
        prodConsole.error(`Failed to update operation ${id}:`, putRequest.error);
        reject(putRequest.error);
      };
    };

    getRequest.onerror = () => {
      prodConsole.error(`Failed to get operation ${id}:`, getRequest.error);
      reject(getRequest.error);
    };
  });
}

export function removeFromDB(db: IDBDatabase, id: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction([QUEUE_STORE], "readwrite");
    const store = tx.objectStore(QUEUE_STORE);
    const request = store.delete(id);

    request.onsuccess = () => resolve();
    request.onerror = () => {
      prodConsole.error(`Failed to remove operation ${id}:`, request.error);
      reject(request.error);
    };
  });
}

export function removeManyFromDB(db: IDBDatabase, ids: string[]): Promise<void> {
  return new Promise((resolve, reject) => {
    if (ids.length === 0) {
      resolve();
      return;
    }
    const tx = db.transaction([QUEUE_STORE], "readwrite");
    const store = tx.objectStore(QUEUE_STORE);

    let completed = 0;
    let hasError = false;

    ids.forEach((id) => {
      const request = store.delete(id);
      request.onsuccess = () => {
        completed++;
        if (completed === ids.length && !hasError) {
          resolve();
        }
      };
      request.onerror = () => {
        if (!hasError) {
          hasError = true;
          prodConsole.error(`Failed to remove operations:`, request.error);
          reject(request.error);
        }
      };
    });
  });
}

export function clearAllFromDB(db: IDBDatabase): Promise<void> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction([QUEUE_STORE], "readwrite");
    const store = tx.objectStore(QUEUE_STORE);
    const request = store.clear();

    request.onsuccess = () => resolve();
    request.onerror = () => {
      prodConsole.error("Failed to clear operations:", request.error);
      reject(request.error);
    };
  });
}
