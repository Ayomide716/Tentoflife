import { cn } from "@/lib/utils";

export type Tone = "neutral" | "info" | "success" | "warning" | "danger";

const TONES: Record<Tone, string> = {
  neutral: "bg-muted text-muted-foreground",
  info: "bg-info-soft text-primary",
  success: "bg-success-soft text-success",
  warning: "bg-warning-soft text-warning-ink",
  danger: "bg-danger-soft text-destructive",
};

export function StatusChip({
  tone = "neutral",
  children,
  className,
}: {
  tone?: Tone;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap",
        TONES[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

export const INVOICE_STATUS: Record<string, { label: string; tone: Tone }> = {
  unpaid: { label: "Unpaid", tone: "danger" },
  part_paid: { label: "Part paid", tone: "warning" },
  paid: { label: "Paid", tone: "success" },
  void: { label: "Void", tone: "neutral" },
  empty: { label: "No items", tone: "neutral" },
};

export const LAB_STATUS: Record<string, { label: string; tone: Tone }> = {
  ordered: { label: "Awaiting sample", tone: "warning" },
  collected: { label: "In progress", tone: "info" },
  resulted: { label: "Awaiting release", tone: "info" },
  released: { label: "Released", tone: "success" },
  cancelled: { label: "Cancelled", tone: "neutral" },
};

export const FLAG: Record<string, { label: string; tone: Tone }> = {
  normal: { label: "Normal", tone: "neutral" },
  low: { label: "Low", tone: "warning" },
  high: { label: "High", tone: "warning" },
  abnormal: { label: "Abnormal", tone: "warning" },
  critical: { label: "Critical", tone: "danger" },
};
