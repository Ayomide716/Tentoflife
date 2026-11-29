import { Label } from "@/components/ui/label";

/**
 * A labelled field. Labels stay on one line so fields side by side line up;
 * "Optional" sits quietly after the label and any hint goes under the input.
 */
export function FormField({
  id,
  label,
  hint,
  optional,
  error,
  children,
}: {
  id: string;
  label: string;
  hint?: string;
  optional?: boolean;
  error?: string;
  children: React.ReactNode;
}) {
  // Older call sites pass hint="Optional".
  const isOptional = optional || hint === "Optional";
  const help = hint && hint !== "Optional" ? hint : null;
  return (
    <div className="min-w-0 space-y-1.5">
      <Label htmlFor={id} className="block truncate font-medium">
        {label}
        {isOptional ? <span className="ml-1 text-xs font-normal text-muted-foreground">(optional)</span> : null}
      </Label>
      {children}
      {error ? (
        <p className="text-[0.8125rem] text-destructive" role="alert">
          {error}
        </p>
      ) : help ? (
        <p className="text-xs text-muted-foreground">{help}</p>
      ) : null}
    </div>
  );
}

export function FormError({ children }: { children: React.ReactNode }) {
  if (!children) return null;
  return (
    <p role="alert" className="rounded-md bg-danger-soft px-3 py-2 text-[0.8125rem] text-destructive">
      {children}
    </p>
  );
}
