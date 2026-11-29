import { Skeleton } from "@/components/ui/skeleton";

export function TableSkeleton({ label = "Loading" }: { label?: string }) {
  return (
    <div aria-busy="true" aria-label={label}>
      <Skeleton className="h-9 w-full max-w-md" />
      <Skeleton className="mt-4 h-[420px] w-full" />
    </div>
  );
}
