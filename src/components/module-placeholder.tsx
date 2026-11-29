import Link from "next/link";
import { Check } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";

export function ModulePlaceholder({
  title,
  phase,
  summary,
  features,
}: {
  title: string;
  phase: string;
  summary: string;
  features: string[];
}) {
  return (
    <>
      <PageHeader title={title} description={summary} />
      <div className="max-w-2xl rounded-lg border bg-card p-5 sm:p-6">
        <p className="font-medium">Coming in {phase}</p>
        <p className="mt-1 text-muted-foreground">This is what you will be able to do here:</p>
        <ul className="mt-4 space-y-2.5">
          {features.map((f) => (
            <li key={f} className="flex gap-2.5">
              <Check className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
              <span>{f}</span>
            </li>
          ))}
        </ul>
        <div className="mt-6 flex gap-2">
          <Button asChild variant="outline" size="sm">
            <Link href="/patients">Go to Patients</Link>
          </Button>
        </div>
      </div>
    </>
  );
}
