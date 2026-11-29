/**
 * Synthetic demo data. Every name, number and record here is invented and is
 * shown in the UI under a "Demo data" label until Supabase is connected.
 */

export type Coverage = { kind: "self" } | { kind: "hmo"; name: string; enrolleeId: string };

export type Patient = {
  mrn: string;
  firstName: string;
  lastName: string;
  sex: "F" | "M";
  dob: string;
  phone: string;
  coverage: Coverage;
  lastVisit: string;
  balance: number; // naira owed; 0 when settled
  admitted?: { ward: string; bed: string };
  allergies: string[];
  bloodGroup: string;
};

export type Payment = {
  id: string;
  patientName: string;
  mrn: string;
  method: "Cash" | "Transfer" | "POS" | "Paystack";
  amount: number;
  at: string;
  for: string;
};

export type Ward = { name: string; occupied: number; beds: number };

export type QueueStop = { name: string; href: string; waiting: number; longestWaitMin: number; note: string };

export type Attention = {
  id: string;
  tone: "critical" | "warning" | "info";
  title: string;
  detail: string;
  module: string;
  href: string;
};

const FIRST_F = [
  "Adaeze",
  "Funmilayo",
  "Aisha",
  "Chiamaka",
  "Ngozi",
  "Temitope",
  "Halima",
  "Blessing",
  "Yetunde",
  "Ifeoma",
  "Zainab",
  "Omolara",
  "Esther",
  "Nkechi",
  "Bukola",
  "Hauwa",
  "Folake",
  "Amarachi",
];
const FIRST_M = [
  "Chinedu",
  "Babatunde",
  "Ibrahim",
  "Emeka",
  "Oluwaseun",
  "Musa",
  "Tunde",
  "Obinna",
  "Abdullahi",
  "Kelechi",
  "Segun",
  "Yakubu",
  "Femi",
  "Uchenna",
  "Damilola",
  "Sani",
  "Ikenna",
  "Gbenga",
];
const LAST = [
  "Okafor",
  "Adeyemi",
  "Bello",
  "Nwosu",
  "Ogunleye",
  "Abubakar",
  "Eze",
  "Balogun",
  "Okonkwo",
  "Danjuma",
  "Adebayo",
  "Chukwu",
  "Afolabi",
  "Lawal",
  "Obi",
  "Ojo",
  "Ibekwe",
  "Usman",
  "Akinola",
  "Nnamdi",
  "Oyelaran",
  "Garba",
  "Iwu",
  "Ajayi",
];
const HMOS = ["Hygeia HMO", "AXA Mansard", "Reliance HMO", "Leadway Health", "NHIA"];
const PREFIX = [
  "0803",
  "0806",
  "0813",
  "0816",
  "0703",
  "0706",
  "0805",
  "0807",
  "0815",
  "0905",
  "0809",
  "0817",
  "0909",
  "0802",
  "0808",
  "0812",
  "0701",
  "0902",
];
const BLOOD = ["O+", "O+", "O+", "A+", "B+", "O-", "AB+", "A-"];
const ALLERGY = ["Penicillin", "Sulfa drugs", "Aspirin", "Groundnuts", "Latex"];
const WARDS = {
  "Male ward": "M",
  "Female ward": "F",
  "Children's ward": "C",
  Maternity: "MAT",
  "Private rooms": "P",
} as const;

function rng(seed: number) {
  return () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
}

function daysBefore(now: Date, days: number, hour = 9, minute = 0) {
  const d = new Date(now);
  d.setUTCDate(d.getUTCDate() - days);
  d.setUTCHours(hour - 1, minute, 0, 0); // WAT is UTC+1
  return d.toISOString();
}

export function getPatients(now: Date): Patient[] {
  const r = rng(20261129);
  const pick = <T>(xs: readonly T[]) => xs[Math.floor(r() * xs.length)];
  const admittedSlots: Patient["admitted"][] = [
    { ward: "Male ward", bed: "M-04" },
    { ward: "Female ward", bed: "F-11" },
    { ward: "Maternity", bed: "MAT-02" },
    { ward: "Children's ward", bed: "C-07" },
    { ward: "Male ward", bed: "M-12" },
    { ward: "Private rooms", bed: "P-03" },
    { ward: "Female ward", bed: "F-02" },
  ];
  const patients: Patient[] = [];
  for (let i = 0; i < 64; i++) {
    const sex = r() < 0.54 ? "F" : "M";
    const first = sex === "F" ? pick(FIRST_F) : pick(FIRST_M);
    const last = pick(LAST);
    const age = i % 11 === 3 ? Math.floor(r() * 12) + 1 : Math.floor(r() * 62) + 18;
    const dob = new Date(
      Date.UTC(now.getUTCFullYear() - age, Math.floor(r() * 12), Math.floor(r() * 27) + 1),
    ).toISOString();
    const hmo = r() < 0.42;
    const daysAgo = i < 9 ? 0 : i < 15 ? 1 : Math.floor(r() * 120) + 2;
    const owes = r() < 0.22;
    const digits = String(Math.floor(r() * 9_000_000) + 1_000_000);
    patients.push({
      mrn: `TOL-${String(10482 - i * 37).padStart(6, "0")}`,
      firstName: first,
      lastName: last,
      sex,
      dob,
      phone: `${pick(PREFIX)} ${digits.slice(0, 3)} ${digits.slice(3)}`,
      coverage: hmo
        ? {
            kind: "hmo",
            name: pick(HMOS),
            enrolleeId: `${Math.floor(r() * 900000) + 100000}/${Math.floor(r() * 9) + 1}`,
          }
        : { kind: "self" },
      lastVisit: daysBefore(now, daysAgo, 8 + Math.floor(r() * 9), Math.floor(r() * 60)),
      balance: owes ? Math.round((r() * 180_000 + 4_000) / 500) * 500 : 0,
      admitted: i % 9 === 1 && admittedSlots.length ? admittedSlots.shift() : undefined,
      allergies: r() < 0.18 ? [pick(ALLERGY)] : [],
      bloodGroup: pick(BLOOD),
    });
  }
  // A same-name pair, because real registers have them and the UI must tell them apart.
  patients[20] = { ...patients[20], firstName: "Adaeze", lastName: "Okafor", sex: "F" };
  patients[41] = { ...patients[41], firstName: "Adaeze", lastName: "Okafor", sex: "F" };
  return patients;
}

export function getPayments(now: Date): Payment[] {
  const rows: [string, string, Payment["method"], number, number, number, string][] = [
    ["Chinedu Okeke", "TOL-010445", "POS", 48_500, 11, 42, "Lab: FBC, LFT, E/U/Cr"],
    ["Temitope Ajayi", "TOL-010408", "Transfer", 215_000, 11, 18, "IPD deposit, Female ward"],
    ["Musa Garba", "TOL-010371", "Cash", 12_000, 10, 55, "Pharmacy: 2 items"],
    ["Ngozi Eze", "TOL-010334", "Paystack", 35_000, 10, 31, "Consultation + malaria RDT"],
    ["Babatunde Ojo", "TOL-010297", "POS", 96_400, 10, 4, "Ultrasound + pharmacy"],
    ["Halima Usman", "TOL-010260", "Cash", 8_500, 9, 47, "Registration + card"],
    ["Emeka Nwosu", "TOL-010223", "Transfer", 410_000, 9, 20, "Surgery balance"],
    ["Folake Akinola", "TOL-010186", "POS", 22_100, 8, 58, "Pharmacy: 4 items"],
  ];
  return rows.map(([patientName, mrn, method, amount, h, m, what], i) => ({
    id: `RCT-${88120 - i}`,
    patientName,
    mrn,
    method,
    amount,
    at: daysBefore(now, 0, h, m),
    for: what,
  }));
}

export const HMO_BILLED_TODAY = 186_000;

export function getWards(): Ward[] {
  return [
    { name: "Male ward", occupied: 14, beds: 18 },
    { name: "Female ward", occupied: 17, beds: 18 },
    { name: "Children's ward", occupied: 6, beds: 10 },
    { name: "Maternity", occupied: 9, beds: 12 },
    { name: "Private rooms", occupied: 4, beds: 6 },
  ];
}

export function wardCode(name: string) {
  return WARDS[name as keyof typeof WARDS] ?? name;
}

export function getQueues(): QueueStop[] {
  return [
    { name: "Front desk", href: "/patients", waiting: 3, longestWaitMin: 6, note: "2 new registrations" },
    { name: "Cashier", href: "/billing", waiting: 5, longestWaitMin: 18, note: "1 HMO authorisation pending" },
    { name: "Laboratory", href: "/laboratory", waiting: 7, longestWaitMin: 24, note: "2 samples to collect" },
    { name: "Pharmacy", href: "/pharmacy", waiting: 4, longestWaitMin: 9, note: "1 prescription on hold" },
  ];
}

export function getAttention(): Attention[] {
  return [
    {
      id: "a1",
      tone: "critical",
      title: "Critical result awaiting approval",
      detail: "Potassium 6.2 mmol/L (ref 3.5–5.1) · Chinedu Okeke, TOL-010445",
      module: "Laboratory",
      href: "/laboratory",
    },
    {
      id: "a2",
      tone: "warning",
      title: "3 drugs below reorder level",
      detail:
        "Amoxicillin 500 mg caps (40 left) · Artemether/Lumefantrine 80/480 (12 packs) · Ceftriaxone 1 g inj (9 vials)",
      module: "Pharmacy",
      href: "/pharmacy",
    },
    {
      id: "a3",
      tone: "warning",
      title: "IPD bill has passed the deposit",
      detail: "Bed M-04, Male ward · ₦86,000 above deposit · Ibrahim Bello",
      module: "Billing",
      href: "/billing",
    },
    {
      id: "a4",
      tone: "info",
      title: "2 batches expire within 30 days",
      detail: "Paracetamol 500 mg (batch PC2209) · Oral rehydration salts (batch OR1187)",
      module: "Pharmacy",
      href: "/pharmacy",
    },
    {
      id: "a5",
      tone: "info",
      title: "November HMO claims due in 6 days",
      detail: "142 encounters across 5 HMOs ready to batch",
      module: "Billing",
      href: "/billing",
    },
  ];
}

export const DEMO_USER = { name: "Funmilayo Adeyemi", firstName: "Funmilayo", role: "Front desk lead" };
