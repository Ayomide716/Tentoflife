/**
 * Tiny IndexedDB store for offline use. Holds a lookup index (patients, current
 * admissions) and a queue of entries made while offline. Cleared on sign-out.
 */
const DB = "tol-offline";
const VERSION = 1;

export type QueueItem =
  | { id: string; kind: "register"; createdAt: string; label: string; payload: Record<string, string>; error?: string }
  | {
      id: string;
      kind: "ward-note";
      createdAt: string;
      label: string;
      payload: Record<string, string>;
      error?: string;
    };

export type OfflinePatient = {
  id: string;
  mrn: string;
  name: string;
  phone: string | null;
  sex: "F" | "M";
  age: number | null;
  hmo: string | null;
  allergies: string[];
};
export type OfflineAdmission = {
  id: string;
  patient: string;
  mrn: string;
  ward: string;
  bed: string;
  allergies: string[];
};
export type OfflineIndex = {
  at: string;
  patients: OfflinePatient[];
  admissions: OfflineAdmission[];
  hmos: { id: number; name: string }[];
};

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") return reject(new Error("No IndexedDB"));
    const req = indexedDB.open(DB, VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains("kv")) db.createObjectStore("kv");
      if (!db.objectStoreNames.contains("queue")) db.createObjectStore("queue", { keyPath: "id" });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function tx<T>(store: string, mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open();
  return new Promise<T>((resolve, reject) => {
    const t = db.transaction(store, mode);
    const req = fn(t.objectStore(store));
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
    t.oncomplete = () => db.close();
  });
}

export const saveIndex = (index: OfflineIndex) => tx("kv", "readwrite", (s) => s.put(index, "index"));
export const loadIndex = () => tx<OfflineIndex | undefined>("kv", "readonly", (s) => s.get("index"));
export const enqueue = (item: QueueItem) => tx("queue", "readwrite", (s) => s.put(item));
export const listQueue = () => tx<QueueItem[]>("queue", "readonly", (s) => s.getAll());
export const dequeue = (id: string) => tx("queue", "readwrite", (s) => s.delete(id));

export async function clearOffline() {
  try {
    await tx("kv", "readwrite", (s) => s.clear());
    await tx("queue", "readwrite", (s) => s.clear());
  } catch {}
}

export const QUEUE_EVENT = "tol:queue-changed";
export function notifyQueueChanged() {
  if (typeof window !== "undefined") window.dispatchEvent(new Event(QUEUE_EVENT));
}
