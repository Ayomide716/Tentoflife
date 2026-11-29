import { Suspense } from "react";
import { notFound } from "next/navigation";
import { PrintHeader } from "@/components/print/print-header";
import { PrintToolbar } from "@/components/print/print-toolbar";
import { getHospital } from "@/lib/billing";
import { getConsultation } from "@/lib/consultations";
import { formatDate, formatDateTime } from "@/lib/format";

export const metadata = { title: "Consultation" };

async function Note({ params }: { params: PageProps<"/print/consultation/[id]">["params"] }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const [c, hospital] = await Promise.all([getConsultation(id), getHospital()]);
  if (!c) notFound();
  const n = c.note;
  const vitals = [
    n.temperature !== null ? `Temp ${n.temperature} °C` : null,
    n.pulse !== null ? `Pulse ${n.pulse}` : null,
    n.bpSystolic !== null ? `BP ${n.bpSystolic}/${n.bpDiastolic ?? "–"}` : null,
    n.respRate !== null ? `Resp ${n.respRate}` : null,
    n.spo2 !== null ? `SpO₂ ${n.spo2}%` : null,
    n.weightKg !== null ? `Weight ${n.weightKg} kg` : null,
    n.heightCm !== null ? `Height ${n.heightCm} cm` : null,
  ].filter(Boolean);
  const rx = c.prescriptions.filter((r) => r.status !== "cancelled");
  return (
    <>
      <style>{"@page { size: A4; margin: 16mm; }"}</style>
      <main className="mx-auto max-w-[180mm] px-6 pb-12 text-[13px] print:px-0">
        <PrintHeader hospital={hospital} title="Consultation" />
        <section className="mb-6 grid grid-cols-2 gap-x-8 gap-y-1">
          <div>
            <b>{c.patient.name}</b> · MRN {c.patient.mrn}
          </div>
          <div className="text-right">{c.number}</div>
          <div>
            {c.patient.sex === "F" ? "Female" : "Male"}
            {c.patient.age !== null ? `, ${c.patient.age} yrs` : ""}
            {c.patient.genotype ? ` · Genotype ${c.patient.genotype}` : ""}
            {c.patient.bloodGroup ? ` · ${c.patient.bloodGroup}` : ""}
          </div>
          <div className="text-right">{formatDateTime(c.createdAt)}</div>
          {c.patient.allergies.length ? (
            <div className="col-span-2 font-bold">Allergies: {c.patient.allergies.join(", ")}</div>
          ) : null}
        </section>
        {vitals.length ? <Block title="Vital signs">{vitals.join(" · ")}</Block> : null}
        <Block title="Presenting complaint">{n.complaint}</Block>
        {n.history ? <Block title="History">{n.history}</Block> : null}
        {n.examination ? <Block title="Examination">{n.examination}</Block> : null}
        <Block title="Diagnosis">
          {n.diagnosis || "—"}
          {n.diagnosisCode ? ` (${n.diagnosisCode})` : ""}
        </Block>
        {n.plan ? <Block title="Plan">{n.plan}</Block> : null}
        {c.labs.length ? (
          <Block title="Tests ordered">
            {c.labs.map((o) => `${o.number}: ${o.results.map((r) => r.test).join(", ")}`).join("; ")}
          </Block>
        ) : null}
        {rx.length ? (
          <section className="mb-4 rounded border border-neutral-300 p-3">
            <h2 className="mb-2 text-[15px] font-bold">℞ Prescription</h2>
            <ol className="list-decimal space-y-1.5 pl-5">
              {rx
                .flatMap((r) => r.items)
                .map((i) => (
                  <li key={i.id}>
                    <b>{i.drug}</b> × {i.quantity} {i.unit}
                    {i.instructions ? <span className="block">{i.instructions}</span> : null}
                  </li>
                ))}
            </ol>
          </section>
        ) : null}
        {n.followUpDate ? <Block title="Follow-up">{formatDate(n.followUpDate)}</Block> : null}
        <footer className="mt-16 grid grid-cols-2 gap-8 text-[12px]">
          <div>
            <b>{c.doctor ?? ""}</b>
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
      <div className="whitespace-pre-wrap">{children}</div>
    </section>
  );
}

export default function PrintConsultationPage(props: PageProps<"/print/consultation/[id]">) {
  return (
    <Suspense>
      <PrintToolbar sizes={false} />
      <Note params={props.params} />
    </Suspense>
  );
}
