"use client";

import * as React from "react";
import { toast } from "sonner";
import { getOfflineIndex } from "@/lib/actions/offline";
import { registerPatient } from "@/lib/actions/patients";
import { addWardNote } from "@/lib/actions/wards";
import {
  dequeue,
  enqueue,
  listQueue,
  loadIndex,
  notifyQueueChanged,
  QUEUE_EVENT,
  saveIndex,
  type QueueItem,
} from "@/lib/offline/db";

type Ctx = {
  online: boolean;
  pending: number;
  failed: QueueItem[];
  indexAt: string | null;
  sync: () => Promise<void>;
};
const OfflineContext = React.createContext<Ctx>({
  online: true,
  pending: 0,
  failed: [],
  indexAt: null,
  sync: async () => {},
});
export const useOffline = () => React.useContext(OfflineContext);

const REFRESH_MS = 10 * 60 * 1000;

function subscribeOnline(cb: () => void) {
  window.addEventListener("online", cb);
  window.addEventListener("offline", cb);
  return () => {
    window.removeEventListener("online", cb);
    window.removeEventListener("offline", cb);
  };
}

/** Keeps the offline lookup list fresh and sends entries made offline once the connection is back. */
export function OfflineProvider({
  children,
  refreshIndex = true,
}: {
  children: React.ReactNode;
  refreshIndex?: boolean;
}) {
  const online = React.useSyncExternalStore(
    subscribeOnline,
    () => navigator.onLine,
    () => true,
  );
  const [pending, setPending] = React.useState(0);
  const [failed, setFailed] = React.useState<QueueItem[]>([]);
  const [indexAt, setIndexAt] = React.useState<string | null>(null);
  const syncing = React.useRef(false);

  const recount = React.useCallback(async () => {
    try {
      const q = await listQueue();
      setPending(q.length);
      setFailed(q.filter((i) => !!i.error));
    } catch {}
  }, []);

  const sync = React.useCallback(async () => {
    if (syncing.current || !navigator.onLine) return;
    syncing.current = true;
    let sent = 0;
    try {
      const queue = (await listQueue()).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
      for (const item of queue) {
        const r =
          item.kind === "register"
            ? await registerPatient(item.payload).catch(() => null)
            : await addWardNote(item.payload as Parameters<typeof addWardNote>[0]).catch(() => null);
        if (!r) break; // still offline, try again later
        if (r.ok) {
          await dequeue(item.id);
          sent++;
        } else {
          const message = "errors" in r ? Object.values(r.errors)[0] || r.formError || "Check the details" : r.error;
          await enqueue({ ...item, error: message });
        }
      }
    } finally {
      syncing.current = false;
      await recount();
      if (sent)
        toast.success(
          `${sent} entr${sent === 1 ? "y" : "ies"} made offline ${sent === 1 ? "has" : "have"} been saved.`,
        );
    }
  }, [recount]);

  const refresh = React.useCallback(async () => {
    if (!navigator.onLine || !refreshIndex) return;
    try {
      const current = await loadIndex().catch(() => undefined);
      if (current && Date.now() - Date.parse(current.at) < REFRESH_MS) {
        setIndexAt(current.at);
        return;
      }
      const index = await getOfflineIndex();
      await saveIndex(index);
      setIndexAt(index.at);
    } catch {}
  }, [refreshIndex]);

  React.useEffect(() => {
    if ("serviceWorker" in navigator && process.env.NODE_ENV === "production") {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
    const kick = () => {
      void recount();
      void sync();
      void refresh();
    };
    const t = setTimeout(kick, 0);
    const interval = setInterval(() => void refresh(), REFRESH_MS);
    window.addEventListener("online", kick);
    window.addEventListener(QUEUE_EVENT, recount);
    return () => {
      clearTimeout(t);
      clearInterval(interval);
      window.removeEventListener("online", kick);
      window.removeEventListener(QUEUE_EVENT, recount);
    };
  }, [recount, sync, refresh]);

  return (
    <OfflineContext.Provider value={{ online, pending, failed, indexAt, sync }}>{children}</OfflineContext.Provider>
  );
}

/** Queue an entry to send when the connection returns. */
export async function saveForLater(item: Omit<QueueItem, "id" | "createdAt">) {
  await enqueue({ ...item, id: crypto.randomUUID(), createdAt: new Date().toISOString() } as QueueItem);
  notifyQueueChanged();
}
