import { Suspense } from "react";
import { notFound } from "next/navigation";
import { PrintHeader } from "@/components/print/print-header";
import { PrintToolbar } from "@/components/print/print-toolbar";
import { getHospital } from "@/lib/billing";
import { formatDate, formatNaira } from "@/lib/format";
import { getPurchaseOrder } from "@/lib/purchasing";

export const metadata = { title: "Purchase order" };

async function Doc({ params }: { params: PageProps<"/print/po/[id]">["params"] }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const [po, hospital] = await Promise.all([getPurchaseOrder(id), getHospital()]);
  if (!po) notFound();
  const total = po.items.reduce((t, i) => t + i.ordered * (i.unitCost ?? 0), 0);
  return (
    <>
      <style>{"@page { size: A4; margin: 16mm; }"}</style>
      <main className="mx-auto max-w-[180mm] px-6 pb-12 text-[13px] print:px-0">
        <PrintHeader hospital={hospital} title="Purchase order" />
        <section className="mb-6 grid grid-cols-2 gap-6">
          <div>
            <div className="text-neutral-600">To</div>
            <div className="font-semibold">{po.supplier.name}</div>
            {po.supplier.address ? <div>{po.supplier.address}</div> : null}
            {[po.supplier.phone, po.supplier.email].filter(Boolean).length ? (
              <div>{[po.supplier.phone, po.supplier.email].filter(Boolean).join(" · ")}</div>
            ) : null}
          </div>
          <div className="text-right">
            <div>
              Order no. <b>{po.number}</b>
            </div>
            <div>Date {formatDate(po.createdAt)}</div>
            {po.expectedOn ? <div>Deliver by {formatDate(po.expectedOn)}</div> : null}
          </div>
        </section>
        <table className="w-full border-collapse">
          <thead>
            <tr className="border-b-2 border-black text-left">
              <th className="py-1.5 font-semibold">#</th>
              <th className="py-1.5 font-semibold">Item</th>
              <th className="py-1.5 text-right font-semibold">Quantity</th>
              <th className="py-1.5 text-right font-semibold">Unit cost</th>
              <th className="py-1.5 text-right font-semibold">Amount</th>
            </tr>
          </thead>
          <tbody>
            {po.items.map((i, n) => (
              <tr key={i.id} className="border-b border-neutral-200">
                <td className="py-1.5 pr-2">{n + 1}</td>
                <td className="py-1.5 pr-2">{i.drug}</td>
                <td className="py-1.5 text-right tabular">
                  {i.ordered} {i.unit}
                </td>
                <td className="py-1.5 text-right tabular">{i.unitCost !== null ? formatNaira(i.unitCost) : ""}</td>
                <td className="py-1.5 text-right tabular">
                  {i.unitCost !== null ? formatNaira(i.ordered * i.unitCost) : ""}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {total ? (
          <div className="mt-3 ml-auto flex w-64 justify-between font-semibold">
            <span>Total</span>
            <span className="tabular">{formatNaira(total)}</span>
          </div>
        ) : null}
        {po.notes ? <p className="mt-6">Notes: {po.notes}</p> : null}
        <footer className="mt-16 grid grid-cols-2 gap-8 text-[12px]">
          <div>
            Ordered by <b>{po.createdBy ?? ""}</b>
          </div>
          <div className="text-right">Authorised ______________________</div>
        </footer>
      </main>
    </>
  );
}

export default function PrintPOPage(props: PageProps<"/print/po/[id]">) {
  return (
    <Suspense>
      <PrintToolbar sizes={false} />
      <Doc params={props.params} />
    </Suspense>
  );
}
