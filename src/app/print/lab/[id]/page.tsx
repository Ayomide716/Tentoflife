import { Suspense } from "react";
import { notFound } from "next/navigation";
import { PrintHeader } from "@/components/print/print-header";
import { PrintToolbar } from "@/components/print/print-toolbar";
import { getHospital } from "@/lib/billing";
import { ageFrom, formatDate, formatDateTime } from "@/lib/format";
import { getLabOrder, refRange } from "@/lib/lab";

export const metadata = { title: "Lab report" };

const FLAG_TEXT: Record<string, string> = { low: "L", high: "H", critical: "CRITICAL", abnormal: "ABN" };

async function Report({ params }: { params: PageProps<"/print/lab/[id]">["params"] }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const [order, hospital] = await Promise.all([getLabOrder(id), getHospital()]);
  if (!order) notFound();
  const p = order.patient;
  const draft = order.status !== "released";
  return (
    <>
      <style>{"@page { size: A4; margin: 16mm; }"}</style>
      <main className="mx-auto max-w-[180mm] px-6 pb-12 text-[13px] print:px-0">
        <PrintHeader hospital={hospital} title={draft ? "Lab report (not released)" : "Laboratory report"} />
        <section className="mb-6 grid grid-cols-2 gap-x-8 gap-y-1">
          <div>
            <b>{p.full_name}</b>
          </div>
          <div className="text-right">
            Report no. <b>{order.number}</b>
          </div>
          <div>
            MRN {p.mrn} · {p.sex === "F" ? "Female" : "Male"}
            {p.date_of_birth ? `, ${ageFrom(p.date_of_birth, new Date())} yrs` : ""}
          </div>
          <div className="text-right">Requested {formatDate(order.createdAt)}</div>
          <div>{order.requestedBy ? `Requested by ${order.requestedBy}` : ""}</div>
          <div className="text-right">{order.collectedAt ? `Collected ${formatDateTime(order.collectedAt)}` : ""}</div>
        </section>
        {order.clinicalNotes ? <p className="mb-4">Clinical notes: {order.clinicalNotes}</p> : null}
        <table className="w-full border-collapse">
          <thead>
            <tr className="border-b-2 border-black text-left">
              <th className="py-1.5 font-semibold">Test</th>
              <th className="py-1.5 font-semibold">Result</th>
              <th className="py-1.5 font-semibold">Flag</th>
              <th className="py-1.5 font-semibold">Reference</th>
            </tr>
          </thead>
          <tbody>
            {order.results.map((r) => (
              <tr key={r.id} className="border-b border-neutral-200 align-top">
                <td className="py-2 pr-3">
                  {r.test.name}
                  <div className="text-[11px] text-neutral-500">{r.test.sample_type}</div>
                </td>
                <td className={`py-2 pr-3 whitespace-pre-wrap ${r.flag && r.flag !== "normal" ? "font-bold" : ""}`}>
                  {r.value || "—"} {r.value && r.test.unit ? r.test.unit : ""}
                </td>
                <td className="py-2 pr-3 font-bold">{r.flag ? (FLAG_TEXT[r.flag] ?? "") : ""}</td>
                <td className="py-2 text-neutral-600">{refRange(r.test)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <footer className="mt-12 grid grid-cols-2 gap-8 text-[12px]">
          <div>
            {order.releasedAt ? (
              <>
                Released by <b>{order.releasedBy}</b>
                <br />
                {formatDateTime(order.releasedAt)}
              </>
            ) : (
              <b>Not yet released. Not for clinical use.</b>
            )}
          </div>
          <div className="text-right text-neutral-600">{hospital.name}</div>
        </footer>
      </main>
    </>
  );
}

export default function LabReportPage(props: PageProps<"/print/lab/[id]">) {
  return (
    <Suspense>
      <PrintToolbar sizes={false} />
      <Report params={props.params} />
    </Suspense>
  );
}
