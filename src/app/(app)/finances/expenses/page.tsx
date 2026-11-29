import { Suspense } from "react";
import { ExpensesView } from "@/components/finances/expenses-view";
import { NoFinanceAccess } from "@/components/finances/no-finance-access";
import { TableSkeleton } from "@/components/table-skeleton";
import { requireStaff } from "@/lib/auth";
import { listAccounts, listCategories, listExpenses } from "@/lib/finances";
import { periodFrom } from "@/lib/period";
import { can } from "@/lib/permissions";

export const metadata = { title: "Expenses" };

const STATUSES = ["pending", "approved", "rejected", "all"];

async function Expenses({ searchParams }: { searchParams: PageProps<"/finances/expenses">["searchParams"] }) {
  const staff = await requireStaff();
  if (!can(staff.role, "recordExpenses")) return <NoFinanceAccess what="record or see expenses" />;
  const sp = await searchParams;
  const { from, to, today } = periodFrom(sp);
  const status = typeof sp.status === "string" && STATUSES.includes(sp.status) ? sp.status : "all";
  const [expenses, accounts, categories] = await Promise.all([
    listExpenses({ status, from, to }),
    listAccounts(),
    listCategories(),
  ]);
  return (
    <ExpensesView
      expenses={expenses}
      accounts={accounts.filter((a) => a.active)}
      categories={categories}
      status={status}
      from={from}
      to={to}
      today={today}
      me={staff.id}
      canApprove={can(staff.role, "approveExpenses")}
      isAdmin={staff.role === "admin"}
      canManageCategories={can(staff.role, "finances")}
    />
  );
}

export default function ExpensesPage(props: PageProps<"/finances/expenses">) {
  return (
    <Suspense fallback={<TableSkeleton label="Loading expenses" />}>
      <Expenses searchParams={props.searchParams} />
    </Suspense>
  );
}
