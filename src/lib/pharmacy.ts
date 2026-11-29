import "server-only";
import { requireStaff } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export type DrugStock = {
  id: number;
  name: string;
  strength: string | null;
  form: string;
  unit: string;
  selling_price: number;
  reorder_level: number;
  active: boolean;
  on_hand: number;
  expired_on_hand: number;
  next_expiry: string | null;
};
export type Batch = {
  id: string;
  batch_no: string;
  expiry_date: string;
  quantity_received: number;
  quantity_on_hand: number;
  cost_price: number | null;
  supplier: string | null;
  received_at: string;
};
export type Movement = {
  id: number;
  change: number;
  reason: string;
  note: string | null;
  moved_at: string;
  by: string | null;
  batch_no: string | null;
};

export async function listStock(): Promise<DrugStock[]> {
  await requireStaff();
  const supabase = await createClient();
  const { data, error } = await supabase.from("drug_stock").select("*").order("name").order("strength");
  if (error) throw new Error(`Couldn't load stock: ${error.message}`);
  return data.map((d) => ({
    ...(d as unknown as DrugStock),
    selling_price: Number(d.selling_price),
    on_hand: Number(d.on_hand),
    expired_on_hand: Number(d.expired_on_hand),
  }));
}

export async function getDrugDetail(id: number) {
  await requireStaff();
  const supabase = await createClient();
  const [batches, moves] = await Promise.all([
    supabase
      .from("drug_batches")
      .select("id, batch_no, expiry_date, quantity_received, quantity_on_hand, cost_price, supplier, received_at")
      .eq("drug_id", id)
      .order("expiry_date"),
    supabase
      .from("stock_movements")
      .select("id, change, reason, note, moved_at, staff:moved_by(full_name), batch:batch_id(batch_no)")
      .eq("drug_id", id)
      .order("moved_at", { ascending: false })
      .limit(30),
  ]);
  if (batches.error || moves.error) throw new Error("Couldn't load this drug's stock.");
  return {
    batches: batches.data.map((b) => ({
      ...b,
      cost_price: b.cost_price === null ? null : Number(b.cost_price),
    })) as Batch[],
    movements: moves.data.map((m) => ({
      id: m.id,
      change: m.change,
      reason: m.reason,
      note: m.note,
      moved_at: m.moved_at,
      by: (m.staff as { full_name: string } | null)?.full_name ?? null,
      batch_no: (m.batch as { batch_no: string } | null)?.batch_no ?? null,
    })) as Movement[],
  };
}

export async function listDispensations(opts: { patientId?: string; limit?: number } = {}) {
  await requireStaff();
  const supabase = await createClient();
  let q = supabase
    .from("dispensations")
    .select(
      "id, number, customer_name, prescriber, dispensed_at, invoice_id, patient:patient_id(full_name, mrn), staff:dispensed_by(full_name), items:dispensation_items(quantity, instructions, drug:drug_id(name, strength, unit))",
    )
    .order("dispensed_at", { ascending: false })
    .limit(opts.limit ?? 100);
  if (opts.patientId) q = q.eq("patient_id", opts.patientId);
  const { data, error } = await q;
  if (error) throw new Error(`Couldn't load dispensing history: ${error.message}`);
  return data.map((d) => {
    const patient = d.patient as { full_name: string; mrn: string } | null;
    // Batches of the same drug are merged into one line.
    const lines = new Map<string, { drug: string; quantity: number; unit: string; instructions: string | null }>();
    for (const it of d.items as unknown as {
      quantity: number;
      instructions: string | null;
      drug: { name: string; strength: string | null; unit: string };
    }[]) {
      const key = `${it.drug.name} ${it.drug.strength ?? ""}`.trim();
      const prev = lines.get(key);
      lines.set(key, {
        drug: key,
        quantity: (prev?.quantity ?? 0) + it.quantity,
        unit: it.drug.unit,
        instructions: prev?.instructions ?? it.instructions,
      });
    }
    return {
      id: d.id,
      number: d.number,
      customer: patient?.full_name ?? d.customer_name ?? "",
      mrn: patient?.mrn ?? null,
      prescriber: d.prescriber,
      dispensedAt: d.dispensed_at,
      invoiceId: d.invoice_id,
      pharmacist: (d.staff as { full_name: string } | null)?.full_name ?? null,
      lines: [...lines.values()],
    };
  });
}
export type DispensationRow = Awaited<ReturnType<typeof listDispensations>>[number];
