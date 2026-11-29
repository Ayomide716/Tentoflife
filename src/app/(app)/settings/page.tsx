import { redirect } from "next/navigation";

// Staff is the only settings area so far.
export default function SettingsPage() {
  redirect("/settings/staff");
}
