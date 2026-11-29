import { PageHeader } from "@/components/page-header";

export function AdminOnly({ title, what }: { title: string; what: string }) {
  return (
    <>
      <PageHeader title={title} />
      <div className="max-w-xl rounded-lg border bg-card p-5 sm:p-6">
        <p className="font-medium">Only administrators can {what}</p>
        <p className="mt-1 text-muted-foreground">Ask one of Tent of Life&apos;s administrators.</p>
      </div>
    </>
  );
}
