import { Suspense } from "react";
import { notFound } from "next/navigation";
import { PrintHeader } from "@/components/print/print-header";
import { PrintToolbar } from "@/components/print/print-toolbar";
import { OUTCOMES } from "@/lib/ward-outcomes";
import { getHospital } from "@/lib/billing";
import { ageFrom, daysSince, formatDate, formatDateTime } from "@/lib/format";
import { getAdmission } from "@/lib/wards";

export const metadata = { title: "Discharge summary" };

async function Summary({ params }: { params: PageProps<"/print/discharge/[id]">["params"] }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const [a, hospital] = await Promise.all([getAdmission(id), getHospital()]);
  if (!a) notFound();
  const p = a.patient;
  const meds = a.notes.filter((n) => n.kind === "medication");
  return (
    <>
      <style>{"@page { size: A4; margin: 16mm; }"}</style>
      <main className="mx-auto max-w-[180mm] px-6 pb-12 text-[13px] print:px-0">
        <PrintHeader hospital={hospital} title="Discharge summary" />
        <section className="mb-6 grid grid-cols-2 gap-x-8 gap-y-1">
          <div>
            <b>{p.full_name}</b> · MRN {p.mrn}
          </div>
          <div className="text-right">Admission {a.number}</div>
          <div>
            {p.sex === "F" ? "Female" : "Male"}
            {p.date_of_birth ? `, ${ageFrom(p.date_of_birth, new Date())} yrs` : ""}
            {p.genotype ? ` · Genotype ${p.genotype}` : ""}
            {p.blood_group ? ` · ${p.blood_group}` : ""}
          </div>
          <div className="text-right">
            {formatDate(a.admittedAt)} – {a.dischargedAt ? formatDate(a.dischargedAt) : "still admitted"} (
            {daysSince(a.admittedAt, a.dischargedAt ? new Date(a.dischargedAt) : new Date())} days)
          </div>
          {p.allergies.length ? <div className="col-span-2 font-bold">Allergies: {p.allergies.join(", ")}</div> : null}
        </section>
        <Block title="Reason for admission">{a.reason}</Block>
        <Block title="Ward">{a.stays.map((s) => `${s.ward} (${s.bed})`).join(" → ")}</Block>
        {a.attendingDoctor ? <Block title="Attending doctor">{a.attendingDoctor}</Block> : null}
        {meds.length ? (
          <Block title="Medication given on the ward">
            {[...new Set(meds.map((m) => [m.medication, m.dose].filter(Boolean).join(" ")))].join("; ")}
          </Block>
        ) : null}
        <Block title="Outcome">{OUTCOMES.find(([v]) => v === a.outcome)?.[1] ?? "Not yet discharged"}</Block>
        <Block title="Summary and follow-up">
          <span className="whitespace-pre-wrap">{a.summary ?? "—"}</span>
        </Block>
        <footer className="mt-16 grid grid-cols-2 gap-8 text-[12px]">
          <div>
            Discharged by <b>{a.dischargedBy ?? "—"}</b>
            <br />
            {a.dischargedAt ? formatDateTime(a.dischargedAt) : ""}
          </div>
          <div className="text-right">Signature ______________________</div>
        </footer>
      </main>
    </>
  );
}

function Block({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mb-4">
      <h2 className="mb-1 text-[12px] font-semibold tracking-wide text-neutral-600 uppercase">{title}</h2>
      <div>{children}</div>
    </section>
  );
}

export default function DischargePrintPage(props: PageProps<"/print/discharge/[id]">) {
  return (
    <Suspense>
      <PrintToolbar sizes={false} />
      <Summary params={props.params} />
    </Suspense>
  );
}
