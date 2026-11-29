import { Suspense } from "react";
import { notFound } from "next/navigation";
import { PrintHeader } from "@/components/print/print-header";
import { PrintToolbar } from "@/components/print/print-toolbar";
import { getHospital, getInvoice, METHOD_LABEL } from "@/lib/billing";
import { formatDate, formatDateTime, formatNaira } from "@/lib/format";

export const metadata = { title: "Print bill" };

async function Doc({ params, searchParams }: PageProps<"/print/invoice/[id]">) {
  const { id } = await params;
  const sp = await searchParams;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const [data, hospital] = await Promise.all([getInvoice(id), getHospital()]);
  if (!data) notFound();
  const { invoice, items, payments } = data;
  const thermal = sp.size === "thermal";
  const receiptNo = typeof sp.receipt === "string" ? sp.receipt : null;
  const receipt = receiptNo ? payments.find((p) => p.receipt_no === receiptNo) : null;
  const live = payments.filter((p) => !p.refunded_at);
  const title = receipt ? "Receipt" : invoice.balance > 0 ? "Invoice" : "Receipt";

  return (
    <>
      <style>{thermal ? "@page { size: 80mm auto; margin: 4mm; }" : "@page { size: A4; margin: 16mm; }"}</style>
      <main
        className={
          thermal
            ? "mx-auto w-[72mm] font-mono text-[11px] leading-snug"
            : "mx-auto max-w-[180mm] px-6 pb-12 text-[13px] print:px-0"
        }
      >
        <PrintHeader hospital={hospital} title={title} compact={thermal} />

        <section className={thermal ? "mb-3 space-y-0.5" : "mb-6 grid grid-cols-2 gap-6"}>
          <div>
            <Row k={thermal ? "Patient" : "Billed to"} v={invoice.customer} />
            {invoice.patient_mrn ? <Row k="MRN" v={invoice.patient_mrn} /> : null}
            {invoice.payer === "hmo" ? (
              <Row k="HMO" v={`${invoice.hmo_name}${invoice.hmo_auth_code ? ` (${invoice.hmo_auth_code})` : ""}`} />
            ) : null}
          </div>
          <div className={thermal ? "" : "text-right"}>
            <Row k="Bill no." v={invoice.number} />
            <Row k="Date" v={formatDate(invoice.created_at)} />
            {receipt ? <Row k="Receipt no." v={receipt.receipt_no} /> : null}
          </div>
        </section>

        <table className="w-full border-collapse">
          <thead>
            <tr className={thermal ? "border-y border-dashed border-black/40" : "border-b-2 border-black text-left"}>
              <th className="py-1.5 text-left font-semibold">Item</th>
              <th className="py-1.5 text-right font-semibold">Qty</th>
              {thermal ? null : <th className="py-1.5 text-right font-semibold">Price</th>}
              <th className="py-1.5 text-right font-semibold">Amount</th>
            </tr>
          </thead>
          <tbody>
            {items.map((i) => (
              <tr key={i.id} className={thermal ? "" : "border-b border-neutral-200"}>
                <td className="py-1.5 pr-2 align-top">{i.description}</td>
                <td className="py-1.5 text-right align-top tabular">{i.quantity}</td>
                {thermal ? null : <td className="py-1.5 text-right align-top tabular">{formatNaira(i.unit_price)}</td>}
                <td className="py-1.5 text-right align-top tabular">{formatNaira(i.amount)}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <dl
          className={
            thermal ? "mt-2 space-y-0.5 border-t border-dashed border-black/40 pt-2" : "mt-4 ml-auto w-64 space-y-1"
          }
        >
          <Total k="Total" v={invoice.total} bold />
          <Total k="Paid" v={invoice.paid} />
          <Total k="Balance" v={invoice.balance} bold />
        </dl>

        {receipt ? (
          <p className={thermal ? "mt-3 border-t border-dashed border-black/40 pt-2" : "mt-6"}>
            Received <strong>{formatNaira(receipt.amount)}</strong> by {METHOD_LABEL[receipt.method]}
            {receipt.reference ? ` (ref ${receipt.reference})` : ""} on {formatDateTime(receipt.received_at)}
            {receipt.received_by_name ? `. Cashier: ${receipt.received_by_name}` : ""}.
          </p>
        ) : live.length ? (
          <section className={thermal ? "mt-3 border-t border-dashed border-black/40 pt-2" : "mt-8"}>
            <div className="mb-1 font-semibold">Payments</div>
            {live.map((p) => (
              <div key={p.id} className="flex justify-between gap-2">
                <span>
                  {p.receipt_no} · {METHOD_LABEL[p.method]} · {formatDate(p.received_at)}
                </span>
                <span className="tabular">{formatNaira(p.amount)}</span>
              </div>
            ))}
          </section>
        ) : null}

        {invoice.status === "void" ? <p className="mt-6 font-semibold">VOID: {invoice.void_reason}</p> : null}
        <footer
          className={thermal ? "mt-4 text-center" : "mt-12 border-t pt-4 text-center text-[12px] text-neutral-600"}
        >
          {hospital.receipt_footer ?? "Thank you."}
        </footer>
      </main>
    </>
  );
}

function Row({ k, v }: { k: string; v: string }) {
  return (
    <div>
      <span className="text-neutral-600">{k}: </span>
      <span className="font-medium">{v}</span>
    </div>
  );
}

function Total({ k, v, bold }: { k: string; v: number; bold?: boolean }) {
  return (
    <div className={`flex justify-between gap-4 ${bold ? "font-semibold" : ""}`}>
      <dt>{k}</dt>
      <dd className="tabular">{formatNaira(v)}</dd>
    </div>
  );
}

export default function PrintInvoicePage(props: PageProps<"/print/invoice/[id]">) {
  return (
    <Suspense>
      <PrintToolbar />
      <Doc {...props} />
    </Suspense>
  );
}
