import {
  BedDouble,
  ChartColumn,
  FlaskConical,
  Landmark,
  LayoutGrid,
  Pill,
  ReceiptText,
  Settings,
  Stethoscope,
  Users,
  type LucideIcon,
} from "lucide-react";

export type NavItem = { title: string; href: string; icon: LucideIcon; shortcut?: string };

export const NAV_MAIN: NavItem[] = [
  { title: "Today", href: "/", icon: LayoutGrid, shortcut: "G T" },
  { title: "Patients", href: "/patients", icon: Users, shortcut: "G P" },
  { title: "Consultations", href: "/consultations", icon: Stethoscope, shortcut: "G C" },
  { title: "Billing", href: "/billing", icon: ReceiptText, shortcut: "G B" },
  { title: "Pharmacy", href: "/pharmacy", icon: Pill, shortcut: "G R" },
  { title: "Laboratory", href: "/laboratory", icon: FlaskConical, shortcut: "G L" },
  { title: "Wards", href: "/wards", icon: BedDouble, shortcut: "G W" },
];

export const NAV_SECONDARY: NavItem[] = [
  { title: "Finances", href: "/finances", icon: Landmark },
  { title: "Reports", href: "/reports", icon: ChartColumn },
  { title: "Settings", href: "/settings", icon: Settings },
];

export function isActive(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
}
