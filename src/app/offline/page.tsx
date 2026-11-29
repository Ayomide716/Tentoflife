import { OfflineProvider } from "@/components/offline/offline-provider";
import { OfflineTools } from "@/components/offline/offline-tools";

export const metadata = { title: "Offline" };

// Works with no connection: the service worker serves this page from the device,
// and everything on it reads from or writes to the device's own storage.
export default function OfflinePage() {
  return (
    <OfflineProvider refreshIndex={false}>
      <OfflineTools />
    </OfflineProvider>
  );
}
