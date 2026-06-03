import { prodConsole } from "@/lib/production-logger";
import { QUEUE_STORE, type QueuedOperation } from "./types";

export function getPendingFromDB(db: IDBDatabase, tenantId?: string): Promise<QueuedOperation[]> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction([QUEUE_STORE], "readonly");
    const store = tx.objectStore(QUEUE_STORE);
    const index = store.index("status");
    const request = index.getAll("pending");

    request.onsuccess = () => {
      let results = (request.result || []) as QueuedOperation[];
      if (tenantId) {
        results = results.filter((op) => op.metadata?.tenant_id === tenantId);
      }
      resolve(results);
    };

    request.onerror = () => {
      prodConsole.error("Failed to get pending operations:", request.error);
      reject(request.error);
    };
  });
}

export function getAllFromDB(db: IDBDatabase, tenantId?: string): Promise<QueuedOperation[]> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction([QUEUE_STORE], "readonly");
    const store = tx.objectStore(QUEUE_STORE);
    const request = tenantId
      ? store.index("tenant_id").getAll(tenantId)
      : store.getAll();

    request.onsuccess = () => {
      resolve((request.result || []) as QueuedOperation[]);
    };

    request.onerror = () => {
      prodConsole.error("Failed to get all operations:", request.error);
      reject(request.error);
    };
  });
}

export function getByStatusFromDB(
  db: IDBDatabase,
  status: QueuedOperation["status"],
  tenantId?: string
): Promise<QueuedOperation[]> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction([QUEUE_STORE], "readonly");
    const store = tx.objectStore(QUEUE_STORE);
    const index = store.index("status");
    const request = index.getAll(status);

    request.onsuccess = () => {
      let results = (request.result || []) as QueuedOperation[];
      if (tenantId) {
        results = results.filter((op) => op.metadata?.tenant_id === tenantId);
      }
      resolve(results);
    };

    request.onerror = () => {
      prodConsole.error("Failed to get operations by status:", request.error);
      reject(request.error);
    };
  });
}
