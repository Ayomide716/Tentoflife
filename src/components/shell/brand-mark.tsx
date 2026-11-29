import { cn } from "@/lib/utils";

/**
 * Stand-in mark until Tent of Life supplies its logo: a tent in brand blue
 * with the doorway open and a yellow light above it.
 */
export function BrandMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true" className={cn("size-7 shrink-0", className)}>
      <rect width="32" height="32" rx="8" className="fill-brand-blue" />
      <path d="M16 8.5 6.5 24h19L16 8.5Z" fill="white" />
      <path d="M16 15.5 12.6 24h6.8L16 15.5Z" className="fill-brand-blue" />
      <circle cx="16" cy="6.6" r="2.1" className="fill-brand-yellow" />
    </svg>
  );
}
