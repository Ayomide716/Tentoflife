import { ROLE_LABEL, requireStaff } from "@/lib/auth";
import { UserMenuClient } from "./user-menu-client";

export async function UserMenu() {
  const staff = await requireStaff();
  return <UserMenuClient name={staff.fullName} role={ROLE_LABEL[staff.role]} email={staff.email} />;
}
