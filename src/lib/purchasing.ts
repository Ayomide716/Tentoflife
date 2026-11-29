import "server-only";
import { requireStaff } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export type Supplier = {
  id: number;
  name: string;
  phone: string | null;
  email: string | null;
  address: string | null;
  active: boolean;
};
export type POStatus = "draft" | "ordered" | "partial" | "received" | "cancelled";

export async function listSuppliers(): Promise<Supplier[]> {
  await requireStaff();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("suppliers")
    .select("id, name, phone, email, address, active")
    .order("name");
  if (error) throw new Error(`Couldn't load suppliers: ${error.message}`);
  return data;
}

export async function listPurchaseOrders(status?: string) {
  await requireStaff();
  const supabase = await createClient();
  let q = supabase
    .from("purchase_orders")
    .select(
      "id, number, status, created_at, expected_on, supplier:supplier_id(name), items:purchase_order_items(quantity_ordered, quantity_received, unit_cost)",
    )
    .order("created_at", { ascending: false })
    .limit(200);
  if (status === "open") q = q.in("status", ["draft", "ordered", "partial"]);
  else if (status && status !== "all") q = q.eq("status", status);
  const { data, error } = await q;
  if (error) throw new Error(`Couldn't load purchase orders: ${error.message}`);
  return data.map((p) => {
    const items = p.items as { quantity_ordered: number; quantity_received: number; unit_cost: number | null }[];
    return {
      id: p.id,
      number: p.number,
      status: p.status as POStatus,
      createdAt: p.created_at,
      expectedOn: p.expected_on,
      supplier: (p.supplier as unknown as { name: string }).name,
      lines: items.length,
      total: items.reduce((t, i) => t + i.quantity_ordered * Number(i.unit_cost ?? 0), 0),
      outstanding: items.reduce((t, i) => t + (i.quantity_ordered - i.quantity_received), 0),
    };
  });
}
export type PORow = Awaited<ReturnType<typeof listPurchaseOrders>>[number];

export async function getPurchaseOrder(id: string) {
  await requireStaff();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("purchase_orders")
    .select(
      "*, supplier:supplier_id(name, phone, email, address), creator:created_by(full_name), items:purchase_order_items(id, quantity_ordered, quantity_received, unit_cost, drug:drug_id(id, name, strength, unit))",
    )
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error(`Couldn't load this order: ${error.message}`);
  if (!data) return null;
  return {
    id: data.id,
    number: data.number,
    status: data.status as POStatus,
    notes: data.notes,
    expectedOn: data.expected_on,
    createdAt: data.created_at,
    orderedAt: data.ordered_at,
    receivedAt: data.received_at,
    createdBy: (data.creator as { full_name: string } | null)?.full_name ?? null,
    supplier: data.supplier as unknown as {
      name: string;
      phone: string | null;
      email: string | null;
      address: string | null;
    },
    items: (
      data.items as unknown as {
        id: string;
        quantity_ordered: number;
        quantity_received: number;
        unit_cost: number | null;
        drug: { id: number; name: string; strength: string | null; unit: string };
      }[]
    ).map((i) => ({
      id: i.id,
      ordered: i.quantity_ordered,
      received: i.quantity_received,
      unitCost: i.unit_cost === null ? null : Number(i.unit_cost),
      drug: [i.drug.name, i.drug.strength].filter(Boolean).join(" "),
      unit: i.drug.unit,
    })),
  };
}
export type PODetail = NonNullable<Awaited<ReturnType<typeof getPurchaseOrder>>>;
