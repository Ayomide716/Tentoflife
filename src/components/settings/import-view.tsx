"use client";

import * as React from "react";
import Link from "next/link";
import { CircleCheck, Download, FileSpreadsheet, Loader2, Upload } from "lucide-react";
import { FormError } from "@/components/form-field";
import { StatusChip } from "@/components/status-chip";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { importPatients, type ImportRow } from "@/lib/actions/settings";
import { normalisePhone } from "@/lib/phone";
import { cn } from "@/lib/utils";

const FIELDS = [
  { key: "fullName", label: "Full name", words: ["name", "fullname", "patientname", "patient", "names"] },
  {
    key: "firstName",
    label: "First name",
    words: ["firstname", "first", "givenname", "othernames", "othername", "forename"],
  },
  { key: "lastName", label: "Surname", words: ["surname", "lastname", "last", "familyname"] },
  { key: "sex", label: "Sex", words: ["sex", "gender", "mf"] },
  { key: "dob", label: "Date of birth", words: ["dob", "dateofbirth", "birthdate", "birthday", "datebirth"] },
  { key: "age", label: "Age (if no date of birth)", words: ["age", "ageyrs", "ageyears", "years"] },
  {
    key: "phone",
    label: "Phone",
    words: ["phone", "phonenumber", "mobile", "tel", "telephone", "gsm", "phoneno", "contact"],
  },
  { key: "email", label: "Email", words: ["email", "emailaddress", "mail"] },
  { key: "address", label: "Address", words: ["address", "homeaddress", "residence"] },
  { key: "hmo", label: "HMO", words: ["hmo", "insurance", "insurer", "scheme", "nhis", "nhia", "coverage"] },
  {
    key: "enrolleeId",
    label: "Enrollee ID",
    words: ["enrolleeid", "enrollee", "hmoid", "hmono", "insuranceno", "policyno", "nhisno"],
  },
  { key: "bloodGroup", label: "Blood group", words: ["bloodgroup", "blood", "bloodtype", "bg"] },
  { key: "genotype", label: "Genotype", words: ["genotype", "geno", "hbgenotype"] },
  { key: "allergies", label: "Allergies", words: ["allergies", "allergy", "allergic"] },
  { key: "nokName", label: "Next of kin", words: ["nextofkin", "nok", "nokname", "kin", "relative"] },
  {
    key: "nokPhone",
    label: "Next of kin phone",
    words: ["nokphone", "nextofkinphone", "kinphone", "nokno", "nextofkinno"],
  },
] as const;
type FieldKey = (typeof FIELDS)[number]["key"];
const NONE = "__none";
const squash = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");

function cellText(v: unknown): string {
  if (v === null || v === undefined) return "";
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  return String(v).trim();
}

function parseDate(s: string): string | null {
  if (!s) return null;
  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (m) return `${m[1]}-${m[2].padStart(2, "0")}-${m[3].padStart(2, "0")}`;
  // Nigeria writes the day first: 25/12/1990.
  m = s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})$/);
  if (m) {
    const year = m[3].length === 2 ? (Number(m[3]) > 30 ? `19${m[3]}` : `20${m[3]}`) : m[3];
    const month = Number(m[2]);
    const day = Number(m[1]);
    if (month < 1 || month > 12 || day < 1 || day > 31) return null;
    return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  }
  return null;
}

type Parsed = { row: ImportRow | null; problems: string[]; warnings: string[] };

/** Columns of the downloadable template. The headings match the importer's automatic column matching. */
const TEMPLATE: { heading: string; required?: boolean; how: string; example: string }[] = [
  { heading: "First name", required: true, how: "As the patient writes it", example: "Adaeze" },
  { heading: "Surname", required: true, how: "Family name", example: "Okafor" },
  { heading: "Sex", required: true, how: "F or M (Female / Male also work)", example: "F" },
  { heading: "Date of birth", how: "Day/month/year", example: "25/12/1990" },
  { heading: "Phone", how: "11-digit Nigerian mobile", example: "08031234567" },
  { heading: "Email", how: "", example: "" },
  { heading: "Address", how: "", example: "" },
  { heading: "HMO", how: "Leave empty for self-pay", example: "" },
  { heading: "Enrollee ID", how: "Only if they have an HMO", example: "" },
  { heading: "Blood group", how: "A+, A-, B+, B-, AB+, AB-, O+ or O-", example: "O+" },
  { heading: "Genotype", how: "AA, AS, AC, SS or SC", example: "AA" },
  { heading: "Allergies", how: "Separate with commas", example: "Penicillin" },
  { heading: "Next of kin", how: "Name", example: "Chinedu Okafor" },
  { heading: "Next of kin phone", how: "11-digit mobile", example: "08051234567" },
];

function downloadTemplate() {
  const csv = TEMPLATE.map((c) => c.heading).join(",") + "\r\n";
  // The byte-order mark makes Excel open it as UTF-8 (₦, names with accents).
  const url = URL.createObjectURL(new Blob(["\ufeff" + csv], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = "tent-of-life-patients-template.csv";
  a.click();
  URL.revokeObjectURL(url);
}

function TemplateSteps({ hmos }: { hmos: { id: number; name: string }[] }) {
  return (
    <section className="rounded-lg border bg-card">
      <ol className="grid divide-y sm:grid-cols-3 sm:divide-x sm:divide-y-0">
        <li className="p-4 sm:p-5">
          <span className="text-xs font-medium text-muted-foreground">Step 1</span>
          <p className="mt-0.5 font-medium">Download the template</p>
          <p className="mt-1 text-[0.8125rem] text-muted-foreground">A spreadsheet with the right column headings.</p>
          <Button type="button" variant="outline" className="mt-3 gap-1.5" onClick={downloadTemplate}>
            <Download />
            Template (.csv)
          </Button>
        </li>
        <li className="p-4 sm:p-5">
          <span className="text-xs font-medium text-muted-foreground">Step 2</span>
          <p className="mt-0.5 font-medium">Fill it in</p>
          <p className="mt-1 text-[0.8125rem] text-muted-foreground">
            Open it in Excel or Google Sheets. One patient per row; only first name, surname and sex are required.
          </p>
        </li>
        <li className="p-4 sm:p-5">
          <span className="text-xs font-medium text-muted-foreground">Step 3</span>
          <p className="mt-0.5 font-medium">Upload it below</p>
          <p className="mt-1 text-[0.8125rem] text-muted-foreground">
            Save as CSV or keep it as .xlsx. You&apos;ll see every row checked before anything is saved.
          </p>
        </li>
      </ol>
      <details className="group border-t">
        <summary className="cursor-pointer list-none px-4 py-3 text-[0.8125rem] font-medium text-primary sm:px-5 [&::-webkit-details-marker]:hidden">
          How to fill each column
        </summary>
        <div className="overflow-x-auto px-4 pb-4 sm:px-5">
          <table className="w-full text-left text-[0.8125rem]">
            <thead className="text-xs text-muted-foreground">
              <tr className="border-b">
                <th className="py-2 pr-3 font-medium">Column</th>
                <th className="py-2 pr-3 font-medium">How to fill it</th>
                <th className="hidden py-2 font-medium sm:table-cell">Example</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {TEMPLATE.map((c) => (
                <tr key={c.heading}>
                  <td className="py-2 pr-3 font-medium whitespace-nowrap">
                    {c.heading}
                    {c.required ? <span className="ml-1 text-destructive">*</span> : null}
                  </td>
                  <td className="py-2 pr-3 text-muted-foreground">
                    {c.heading === "HMO"
                      ? `One of: ${hmos.map((h) => h.name).join(", ")}. Leave empty for self-pay.`
                      : c.how || "Optional"}
                  </td>
                  <td className="hidden py-2 font-mono text-xs sm:table-cell">{c.example}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-2 text-xs text-muted-foreground">
            <span className="text-destructive">*</span> Required. Old files with different headings work too:
            you&apos;ll match the columns after uploading.
          </p>
        </div>
      </details>
    </section>
  );
}

export function ImportView({ hmos }: { hmos: { id: number; name: string }[] }) {
  const [fileName, setFileName] = React.useState<string | null>(null);
  const [headers, setHeaders] = React.useState<string[]>([]);
  const [rows, setRows] = React.useState<string[][]>([]);
  const [mapping, setMapping] = React.useState<Record<FieldKey, number | null>>({} as Record<FieldKey, number | null>);
  const [surnameFirst, setSurnameFirst] = React.useState(true);
  const [reading, setReading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [progress, setProgress] = React.useState<{
    done: number;
    total: number;
    imported: number;
    skipped: number;
  } | null>(null);
  const [finished, setFinished] = React.useState(false);

  const onFile = async (file: File) => {
    setError(null);
    setFinished(false);
    setProgress(null);
    setReading(true);
    try {
      let data: string[][];
      if (/\.csv$/i.test(file.name) || file.type === "text/csv") {
        const Papa = (await import("papaparse")).default;
        const text = await file.text();
        data = (Papa.parse<string[]>(text, { skipEmptyLines: true }).data ?? []).map((r) => r.map(cellText));
      } else if (/\.xlsx$/i.test(file.name)) {
        const { readSheet } = await import("read-excel-file/browser");
        data = (await readSheet(file)).map((r) => r.map(cellText));
      } else {
        throw new Error("Choose an .xlsx or .csv file. Old .xls files: open in Excel and save as .xlsx first.");
      }
      data = data.filter((r) => r.some((c) => c !== ""));
      if (data.length < 2) throw new Error("That file has no rows under the header row.");
      const head = data[0];
      const auto = {} as Record<FieldKey, number | null>;
      for (const f of FIELDS) {
        const i = head.findIndex((h) => (f.words as readonly string[]).includes(squash(h)));
        auto[f.key] = i >= 0 ? i : null;
      }
      if (auto.firstName !== null || auto.lastName !== null) {
        if (auto.fullName !== null && (auto.fullName === auto.firstName || auto.fullName === auto.lastName))
          auto.fullName = null;
      }
      setFileName(file.name);
      setHeaders(head);
      setRows(data.slice(1));
      setMapping(auto);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't read that file.");
    } finally {
      setReading(false);
    }
  };

  const parsed: Parsed[] = React.useMemo(() => {
    const get = (r: string[], k: FieldKey) =>
      mapping[k] !== null && mapping[k] !== undefined ? (r[mapping[k]!] ?? "").trim() : "";
    const thisYear = new Date().getFullYear();
    return rows.map((r) => {
      const problems: string[] = [];
      const warnings: string[] = [];
      let first = get(r, "firstName");
      let last = get(r, "lastName");
      const full = get(r, "fullName");
      if ((!first || !last) && full) {
        if (full.includes(",")) {
          const [a, b] = full.split(",").map((x) => x.trim());
          last ||= a;
          first ||= b;
        } else {
          const parts = full.split(/\s+/);
          if (parts.length >= 2) {
            if (surnameFirst) {
              last ||= parts[0];
              first ||= parts.slice(1).join(" ");
            } else {
              first ||= parts.slice(0, -1).join(" ");
              last ||= parts[parts.length - 1];
            }
          }
        }
      }
      const tidy = (s: string) =>
        s
          .replace(/\s+/g, " ")
          .replace(/\b([a-z])/gi, (c) => c.toUpperCase())
          .replace(/\B([A-Z]+)/g, (c) => c.toLowerCase());
      if (!first || !last) problems.push("Name");
      const sexRaw = get(r, "sex").toLowerCase();
      const sex = /^(f|female|w|woman|girl)$/.test(sexRaw) ? "F" : /^(m|male|man|boy)$/.test(sexRaw) ? "M" : null;
      if (!sex) problems.push("Sex");
      let dob = parseDate(get(r, "dob"));
      if (!dob && get(r, "dob")) warnings.push("Date of birth not understood");
      const age = Number(get(r, "age"));
      if (!dob && get(r, "age") && Number.isFinite(age) && age >= 0 && age < 120)
        dob = `${thisYear - Math.floor(age)}-01-01`;
      const phoneRaw = get(r, "phone");
      const phone = phoneRaw ? normalisePhone(phoneRaw) : null;
      if (phoneRaw && !phone) warnings.push("Phone not a Nigerian mobile");
      const hmoRaw = get(r, "hmo");
      const hmo =
        hmoRaw && !/^(none|nil|self|self-?pay|private|cash|-|n\/a)$/i.test(hmoRaw)
          ? hmos.find(
              (h) =>
                squash(h.name).includes(squash(hmoRaw)) || squash(hmoRaw).includes(squash(h.name).replace(/hmo$/, "")),
            )
          : null;
      if (hmoRaw && hmo === undefined) warnings.push(`HMO “${hmoRaw}” not recognised`);
      const blood = get(r, "bloodGroup")
        .toUpperCase()
        .replace(/\s+/g, "")
        .replace(/(POSITIVE|POS|\+VE)$/, "+")
        .replace(/(NEGATIVE|NEG|-VE)$/, "-");
      const geno = get(r, "genotype").toUpperCase();
      return {
        problems,
        warnings,
        row: problems.length
          ? null
          : {
              firstName: tidy(first),
              lastName: tidy(last),
              sex: sex!,
              dob,
              phone,
              email: get(r, "email") || null,
              address: get(r, "address") || null,
              hmoId: hmo?.id ?? null,
              enrolleeId: hmo ? get(r, "enrolleeId") || null : null,
              bloodGroup: blood || null,
              genotype: geno || null,
              allergies: get(r, "allergies")
                .split(/[,;/]/)
                .map((a) => a.trim())
                .filter((a) => a && !/^(nil|none|no|nkda|nka|-)$/i.test(a)),
              nokName: get(r, "nokName") || null,
              nokPhone: get(r, "nokPhone") || null,
            },
      };
    });
  }, [rows, mapping, surnameFirst, hmos]);

  const valid = parsed.filter((p) => p.row);
  const nameMapped = mapping.fullName != null || (mapping.firstName != null && mapping.lastName != null);

  const runImport = async () => {
    setError(null);
    const batch = valid.map((p) => p.row!);
    let imported = 0;
    let skipped = 0;
    setProgress({ done: 0, total: batch.length, imported, skipped });
    for (let i = 0; i < batch.length; i += 200) {
      const r = await importPatients(batch.slice(i, i + 200)).catch(() => null);
      if (!r || !r.ok) {
        setError(
          `${r?.ok === false ? r.error : "Couldn't reach the server."} ${imported} were imported before this stopped; importing the same file again skips them.`,
        );
        setProgress(null);
        return;
      }
      imported += r.data.imported;
      skipped += r.data.skipped;
      setProgress({ done: Math.min(i + 200, batch.length), total: batch.length, imported, skipped });
    }
    setFinished(true);
  };

  if (finished && progress) {
    return (
      <div className="max-w-xl rounded-lg border bg-card p-6">
        <CircleCheck className="size-6 text-success" />
        <p className="mt-3 font-medium">
          {progress.imported} patient{progress.imported === 1 ? "" : "s"} imported
        </p>
        <p className="mt-1 text-muted-foreground">
          {progress.skipped ? `${progress.skipped} skipped because they were already registered. ` : ""}
          {parsed.length - valid.length
            ? `${parsed.length - valid.length} rows weren't imported because of missing names or sex.`
            : ""}
        </p>
        <div className="mt-5 flex gap-2">
          <Button asChild>
            <Link href="/patients">See patients</Link>
          </Button>
          <Button
            variant="outline"
            onClick={() => (setRows([]), setHeaders([]), setFileName(null), setFinished(false), setProgress(null))}
          >
            Import another file
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {headers.length ? null : <TemplateSteps hmos={hmos} />}
      <label
        className={cn(
          "flex cursor-pointer flex-col items-center gap-2 rounded-lg border border-dashed bg-card px-6 py-10 text-center transition-colors hover:border-primary/40 hover:bg-accent",
          reading && "pointer-events-none opacity-70",
        )}
      >
        {reading ? (
          <Loader2 className="size-6 animate-spin text-muted-foreground" />
        ) : (
          <Upload className="size-6 text-muted-foreground" />
        )}
        <span className="font-medium">
          {fileName ? `Loaded ${fileName}: choose another file` : "Upload the filled template (.csv or .xlsx)"}
        </span>
        <span className="max-w-md text-[0.8125rem] text-muted-foreground">
          Older spreadsheets work too, as long as the first row has column headings. Nothing is saved until you press
          Import.
        </span>
        <input
          type="file"
          accept=".xlsx,.csv,text/csv"
          className="sr-only"
          onChange={(e) => e.target.files?.[0] && onFile(e.target.files[0])}
        />
      </label>
      <FormError>{error}</FormError>

      {headers.length ? (
        <>
          <section className="rounded-lg border bg-card p-4 sm:p-5">
            <h2 className="mb-1 flex items-center gap-2 font-semibold">
              <FileSpreadsheet className="size-4" />
              Match the columns
            </h2>
            <p className="mb-4 text-[0.8125rem] text-muted-foreground">
              We guessed from the headings. Fix anything that&apos;s wrong.
            </p>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {FIELDS.map((f) => (
                <label key={f.key} className="space-y-1">
                  <span className="block text-[0.8125rem] font-medium">{f.label}</span>
                  <Select
                    value={mapping[f.key] == null ? NONE : String(mapping[f.key])}
                    onValueChange={(v) => setMapping((m) => ({ ...m, [f.key]: v === NONE ? null : Number(v) }))}
                  >
                    <SelectTrigger className="h-9 w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value={NONE}>Not in this file</SelectItem>
                      {headers.map((h, i) => (
                        <SelectItem key={i} value={String(i)}>
                          {h || `Column ${i + 1}`}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </label>
              ))}
            </div>
            {mapping.fullName != null && (mapping.firstName == null || mapping.lastName == null) ? (
              <div className="mt-4 flex flex-wrap items-center gap-2 text-[0.8125rem]">
                <span className="font-medium">Full names are written</span>
                {[
                  [true, "Surname first (OKAFOR Adaeze)"],
                  [false, "First name first (Adaeze Okafor)"],
                ].map(([v, l]) => (
                  <button
                    key={String(v)}
                    type="button"
                    aria-pressed={surnameFirst === v}
                    onClick={() => setSurnameFirst(v as boolean)}
                    className={cn(
                      "rounded-md border px-2.5 py-1 font-medium",
                      surnameFirst === v ? "border-primary/40 bg-accent" : "hover:bg-muted",
                    )}
                  >
                    {l as string}
                  </button>
                ))}
              </div>
            ) : null}
          </section>

          <section>
            <div className="mb-3 flex flex-wrap items-center gap-3">
              <h2 className="font-semibold">Check before importing</h2>
              <StatusChip tone="success">{valid.length} ready</StatusChip>
              {parsed.length - valid.length ? (
                <StatusChip tone="danger">{parsed.length - valid.length} can&apos;t be imported</StatusChip>
              ) : null}
              <Button
                className="ml-auto gap-1.5"
                disabled={!valid.length || !nameMapped || !!progress}
                onClick={runImport}
              >
                {progress ? <Loader2 className="animate-spin" /> : null}
                {progress ? `Importing ${progress.done} of ${progress.total}…` : `Import ${valid.length} patients`}
              </Button>
            </div>
            <div className="overflow-x-auto rounded-lg border bg-card">
              <table className="w-full min-w-[640px] text-left text-[0.8125rem]">
                <thead className="text-xs text-muted-foreground">
                  <tr className="border-b">
                    <th className="py-2 pr-3 pl-4 font-medium">Row</th>
                    <th className="px-3 py-2 font-medium">Name</th>
                    <th className="px-3 py-2 font-medium">Sex</th>
                    <th className="px-3 py-2 font-medium">Born</th>
                    <th className="px-3 py-2 font-medium">Phone</th>
                    <th className="px-3 py-2 font-medium">HMO</th>
                    <th className="py-2 pr-4 pl-3 font-medium">Check</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {parsed.slice(0, 15).map((p, i) => (
                    <tr key={i} className={p.row ? "" : "bg-danger-soft/50"}>
                      <td className="py-2 pr-3 pl-4 tabular text-muted-foreground">{i + 2}</td>
                      <td className="px-3 py-2 font-medium">{p.row ? `${p.row.firstName} ${p.row.lastName}` : "—"}</td>
                      <td className="px-3 py-2">{p.row?.sex ?? "—"}</td>
                      <td className="px-3 py-2 tabular">{p.row?.dob ?? "—"}</td>
                      <td className="px-3 py-2 tabular">{p.row?.phone ?? "—"}</td>
                      <td className="px-3 py-2">
                        {p.row?.hmoId ? hmos.find((h) => h.id === p.row!.hmoId)?.name : "Self-pay"}
                      </td>
                      <td className="py-2 pr-4 pl-3">
                        {p.problems.length ? (
                          <span className="text-destructive">Missing {p.problems.join(" and ").toLowerCase()}</span>
                        ) : p.warnings.length ? (
                          <span className="text-warning-ink">{p.warnings.join("; ")}</span>
                        ) : (
                          <span className="text-success">OK</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {parsed.length > 15 ? (
              <p className="mt-2 text-xs text-muted-foreground">Showing the first 15 of {parsed.length} rows.</p>
            ) : null}
          </section>
        </>
      ) : null}
    </div>
  );
}
