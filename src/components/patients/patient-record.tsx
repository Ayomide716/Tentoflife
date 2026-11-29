"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowLeft,
  BedDouble,
  FlaskConical,
  MessageCircle,
  Pencil,
  Phone,
  Pill,
  ReceiptText,
  Stethoscope,
} from "lucide-react";
import { INVOICE_STATUS, LAB_STATUS, StatusChip } from "@/components/status-chip";
import { Button } from "@/components/ui/button";
import { logPatientView } from "@/lib/actions/patients";
import type { Invoice } from "@/lib/billing";
import type { ConsultationRow } from "@/lib/consultations";
import { formatDate, formatDateTime, formatNaira } from "@/lib/format";
import type { LabOrderRow } from "@/lib/lab";
import type { PatientRecord } from "@/lib/patients";
import type { Permission } from "@/lib/permissions";
import type { DispensationRow } from "@/lib/pharmacy";
import { intlPhone } from "@/lib/phone";
import { cn } from "@/lib/utils";
import { EditPatientSheet } from "./edit-patient-sheet";

type Admission = {
  id: string;
  number: string;
  status: string;
  reason: string;
  admittedAt: string;
  dischargedAt: string | null;
  bed: string;
  ward: string;
};

export function PatientRecordView({
  patient: p,
  hmos,
  invoices,
  labOrders,
  dispensations,
  admissions,
  consultations,
  can,
}: {
  patient: PatientRecord;
  hmos: { id: number; name: string }[];
  invoices: Invoice[];
  labOrders: LabOrderRow[];
  dispensations: DispensationRow[];
  admissions: Admission[];
  consultations: ConsultationRow[];
  can: Record<Permission, boolean>;
}) {
  const [editing, setEditing] = React.useState(false);
  React.useEffect(() => {
    void logPatientView(p.id);
  }, [p.id]);

  const owing = invoices.filter((i) => i.status === "unpaid" || i.status === "part_paid");
  const owed = owing.reduce((t, i) => t + i.balance, 0);
  const current = admissions.find((a) => a.status === "admitted");
  const q = `patient=${encodeURIComponent(p.mrn)}`;

  return (
    <>
      <Link
        href="/patients"
        className="mb-4 inline-flex items-center gap-1.5 text-[0.8125rem] font-medium text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-3.5" />
        Patients
      </Link>

      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-xl font-semibold tracking-[-0.015em] sm:text-2xl">{p.name}</h1>
          <p className="mt-1 text-muted-foreground">
            <span className="font-mono text-foreground">{p.mrn}</span> · {p.sex === "F" ? "Female" : "Male"}
            {p.age !== null ? `, ${p.age} yrs` : ""} · {p.coverage.kind === "hmo" ? p.coverage.name : "Self-pay"}
            {p.phone ? ` · ${p.phone}` : ""}
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            {p.allergies.length ? <StatusChip tone="danger">Allergy: {p.allergies.join(", ")}</StatusChip> : null}
            {current ? (
              <Link href={`/wards/${current.id}`}>
                <StatusChip tone="info">
                  Admitted · {current.ward}, {current.bed}
                </StatusChip>
              </Link>
            ) : null}
            {owed > 0 ? <StatusChip tone="warning">Owes {formatNaira(owed)}</StatusChip> : null}
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {p.phoneDigits ? (
            <>
              <Button asChild variant="outline" size="icon" className="size-9" aria-label="Call">
                <a href={`tel:+${intlPhone(p.phoneDigits)}`}>
                  <Phone />
                </a>
              </Button>
              <Button asChild variant="outline" size="icon" className="size-9" aria-label="WhatsApp">
                <a href={`https://wa.me/${intlPhone(p.phoneDigits)}`} target="_blank" rel="noreferrer">
                  <MessageCircle />
                </a>
              </Button>
            </>
          ) : null}
          <Button variant="outline" className="h-9 gap-1.5" onClick={() => setEditing(true)}>
            <Pencil />
            Edit details
          </Button>
        </div>
      </div>

      <nav
        aria-label="Start something for this patient"
        className="mb-8 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5"
      >
        {[
          { show: can.consult, href: `/consultations?new=1&${q}`, icon: Stethoscope, label: "Consultation" },
          { show: can.createBills, href: `/billing?new=1&${q}`, icon: ReceiptText, label: "New bill" },
          { show: can.orderLab, href: `/laboratory?new=1&${q}`, icon: FlaskConical, label: "Order tests" },
          { show: can.pharmacy, href: `/pharmacy?dispense=1&${q}`, icon: Pill, label: "Dispense" },
          { show: can.wards && !current, href: `/wards?admit=1&${q}`, icon: BedDouble, label: "Admit" },
        ]
          .filter((a) => a.show)
          .map((a) => (
            <Link
              key={a.label}
              href={a.href}
              className="flex items-center gap-2.5 rounded-lg border bg-card px-3 py-2.5 font-medium transition-colors hover:border-primary/40 hover:bg-accent"
            >
              <a.icon className="size-4 text-primary" />
              {a.label}
            </Link>
          ))}
      </nav>

      <div className="grid gap-8 lg:grid-cols-3">
        <div className="space-y-8 lg:col-span-2">
          <Section title="Consultations">
            {consultations.length === 0 ? (
              <Empty>No consultations yet.</Empty>
            ) : (
              <ul className="divide-y">
                {consultations.slice(0, 10).map((c) => (
                  <li key={c.id}>
                    <Link
                      href={`/consultations/${c.id}`}
                      className="flex items-start gap-3 px-4 py-2.5 hover:bg-muted/50"
                    >
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-medium">{c.diagnosis ?? c.complaint}</span>
                        <span className="block text-xs text-muted-foreground">
                          {formatDate(c.createdAt)}
                          {c.doctor ? ` · ${c.doctor}` : ""}
                        </span>
                      </span>
                      <StatusChip tone={c.status === "open" ? "info" : "neutral"}>
                        {c.status === "open" ? "Open" : "Closed"}
                      </StatusChip>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Section>

          <Section title="Bills" meta={owing.length ? `${owing.length} owing` : undefined}>
            {invoices.length === 0 ? (
              <Empty>No bills yet.</Empty>
            ) : (
              <ul className="divide-y">
                {invoices.slice(0, 12).map((i) => (
                  <li key={i.id}>
                    <Link href={`/billing/${i.id}`} className="flex items-center gap-3 px-4 py-2.5 hover:bg-muted/50">
                      <span className="w-28 shrink-0 font-mono text-[0.8125rem]">{i.number}</span>
                      <span className="min-w-0 flex-1 truncate text-[0.8125rem] text-muted-foreground">
                        {formatDate(i.created_at)} ·{" "}
                        {i.source === "billing"
                          ? "Services"
                          : i.source === "laboratory"
                            ? "Lab"
                            : i.source === "ward"
                              ? "Ward"
                              : "Pharmacy"}
                      </span>
                      <span className="hidden tabular sm:inline">{formatNaira(i.total)}</span>
                      <StatusChip tone={INVOICE_STATUS[i.status].tone}>{INVOICE_STATUS[i.status].label}</StatusChip>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Section>

          <Section title="Lab results">
            {labOrders.length === 0 ? (
              <Empty>No tests ordered yet.</Empty>
            ) : (
              <ul className="divide-y">
                {labOrders.map((o) => (
                  <li key={o.id}>
                    <Link href={`/laboratory/${o.id}`} className="flex items-start gap-3 px-4 py-2.5 hover:bg-muted/50">
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-medium">{o.tests.join(", ")}</span>
                        <span className="block text-xs text-muted-foreground">
                          {o.number} · {formatDate(o.createdAt)}
                        </span>
                      </span>
                      {o.critical ? (
                        <StatusChip tone="danger">Critical</StatusChip>
                      ) : o.abnormal ? (
                        <StatusChip tone="warning">Abnormal</StatusChip>
                      ) : null}
                      <StatusChip tone={LAB_STATUS[o.status].tone}>{LAB_STATUS[o.status].label}</StatusChip>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Section>

          <Section title="Medicines dispensed">
            {dispensations.length === 0 ? (
              <Empty>Nothing dispensed yet.</Empty>
            ) : (
              <ul className="divide-y">
                {dispensations.map((d) => (
                  <li key={d.id} className="px-4 py-2.5">
                    <div className="text-xs text-muted-foreground">
                      {formatDateTime(d.dispensedAt)}
                      {d.prescriber ? ` · ${d.prescriber}` : ""}
                    </div>
                    <ul className="text-[0.8125rem]">
                      {d.lines.map((l) => (
                        <li key={l.drug}>
                          <span className="font-medium">{l.drug}</span> × {l.quantity}
                          {l.instructions ? <span className="text-muted-foreground"> · {l.instructions}</span> : null}
                        </li>
                      ))}
                    </ul>
                  </li>
                ))}
              </ul>
            )}
          </Section>

          <Section title="Admissions">
            {admissions.length === 0 ? (
              <Empty>Never admitted.</Empty>
            ) : (
              <ul className="divide-y">
                {admissions.map((a) => (
                  <li key={a.id}>
                    <Link href={`/wards/${a.id}`} className="flex items-start gap-3 px-4 py-2.5 hover:bg-muted/50">
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-medium">{a.reason}</span>
                        <span className="block text-xs text-muted-foreground">
                          {a.number} · {a.ward}, {a.bed} · {formatDate(a.admittedAt)}
                          {a.dischargedAt ? ` – ${formatDate(a.dischargedAt)}` : ""}
                        </span>
                      </span>
                      <StatusChip tone={a.status === "admitted" ? "info" : "neutral"}>
                        {a.status === "admitted" ? "Admitted" : "Discharged"}
                      </StatusChip>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Section>
        </div>

        <aside>
          <section className="rounded-lg border bg-card p-4">
            <h2 className="mb-3 text-sm font-semibold">Details</h2>
            <dl className="grid grid-cols-[7.5rem_1fr] gap-x-3 gap-y-2 text-[0.8125rem]">
              <Field k="Date of birth" v={p.dobLabel} />
              <Field k="Phone" v={p.phone} />
              <Field k="Email" v={p.email} />
              <Field k="Address" v={p.address} />
              <Field
                k="Coverage"
                v={
                  p.coverage.kind === "hmo"
                    ? `${p.coverage.name}${p.coverage.enrolleeId ? ` · ${p.coverage.enrolleeId}` : ""}`
                    : "Self-pay"
                }
              />
              <Field k="Blood group" v={p.bloodGroup} />
              <Field k="Genotype" v={p.genotype} />
              <Field k="Allergies" v={p.allergies.length ? p.allergies.join(", ") : "None recorded"} />
              <Field
                k="Next of kin"
                v={p.nextOfKin ? `${p.nextOfKin.name}${p.nextOfKin.phone ? ` · ${p.nextOfKin.phone}` : ""}` : null}
              />
              <Field k="Registered" v={formatDate(p.registeredAt)} />
              <Field k="Consent" v={p.consentGivenAt ? `Given ${formatDate(p.consentGivenAt)}` : "Not recorded"} />
            </dl>
          </section>
        </aside>
      </div>

      <EditPatientSheet open={editing} onOpenChange={setEditing} patient={p} hmos={hmos} />
    </>
  );
}

function Section({ title, meta, children }: { title: string; meta?: string; children: React.ReactNode }) {
  return (
    <section>
      <div className="mb-3 flex items-baseline gap-3">
        <h2 className="text-[0.9375rem] font-semibold">{title}</h2>
        {meta ? <span className="text-[0.8125rem] text-warning-ink">{meta}</span> : null}
      </div>
      <div className="overflow-hidden rounded-lg border bg-card">{children}</div>
    </section>
  );
}

function Empty({ children }: { children: React.ReactNode }) {
  return <p className="px-4 py-6 text-center text-[0.8125rem] text-muted-foreground">{children}</p>;
}

function Field({ k, v }: { k: string; v: string | null }) {
  return (
    <>
      <dt className="text-muted-foreground">{k}</dt>
      <dd className={cn("min-w-0 break-words", !v && "text-muted-foreground")}>{v ?? "Not recorded"}</dd>
    </>
  );
}
