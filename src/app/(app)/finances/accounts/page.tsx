import { Suspense } from "react";
import { AccountsView } from "@/components/finances/accounts-view";
import { NoFinanceAccess } from "@/components/finances/no-finance-access";
import { TableSkeleton } from "@/components/table-skeleton";
import { requireStaff } from "@/lib/auth";
import { getAccountBook, listAccounts } from "@/lib/finances";
import { periodFrom } from "@/lib/period";
import { can } from "@/lib/permissions";

export const metadata = { title: "Cash & bank" };

async function Accounts({ searchParams }: { searchParams: PageProps<"/finances/accounts">["searchParams"] }) {
  const staff = await requireStaff();
  if (!can(staff.role, "finances"))
    return <NoFinanceAccess what="see the cash and bank book" expensesLink={can(staff.role, "recordExpenses")} />;
  const sp = await searchParams;
  const { from, to, today } = periodFrom(sp);
  const accounts = await listAccounts();
  const selected =
    accounts.find((a) => String(a.id) === sp.account) ?? accounts.find((a) => a.active) ?? accounts[0] ?? null;
  const book = selected ? await getAccountBook(selected, from, to) : null;
  return <AccountsView accounts={accounts} selected={selected} book={book} from={from} to={to} today={today} />;
}

export default function AccountsPage(props: PageProps<"/finances/accounts">) {
  return (
    <Suspense fallback={<TableSkeleton label="Loading accounts" />}>
      <Accounts searchParams={props.searchParams} />
    </Suspense>
  );
}
