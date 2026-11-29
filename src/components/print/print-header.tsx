import { BrandMark } from "@/components/shell/brand-mark";

export type Hospital = {
  name: string;
  address: string | null;
  phone: string | null;
  email: string | null;
  receipt_footer: string | null;
};

export function PrintHeader({ hospital, title, compact }: { hospital: Hospital; title: string; compact?: boolean }) {
  if (compact) {
    return (
      <header className="mb-3 border-b border-dashed border-black/40 pb-3 text-center">
        <div className="text-[13px] font-bold">{hospital.name}</div>
        {hospital.address ? <div>{hospital.address}</div> : null}
        {hospital.phone ? <div>{hospital.phone}</div> : null}
        <div className="mt-1.5 font-semibold tracking-wide uppercase">{title}</div>
      </header>
    );
  }
  return (
    <header className="mb-8 flex items-start justify-between gap-6 border-b pb-6">
      <div className="flex items-center gap-3">
        <BrandMark className="size-10 print:size-10" />
        <div>
          <div className="text-lg font-semibold">{hospital.name}</div>
          <div className="text-[12px] text-neutral-600">
            {[hospital.address, hospital.phone, hospital.email].filter(Boolean).join(" · ")}
          </div>
        </div>
      </div>
      <div className="text-right text-xl font-semibold tracking-tight">{title}</div>
    </header>
  );
}
