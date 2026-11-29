import Link from "next/link";

export function NoFinanceAccess({ what, expensesLink }: { what: string; expensesLink?: boolean }) {
  return (
    <div className="max-w-xl rounded-lg border bg-card p-5 sm:p-6">
      <p className="font-medium">Only accountants and administrators can {what}</p>
      <p className="mt-1 text-muted-foreground">
        {expensesLink ? (
          <>
            You can still{" "}
            <Link href="/finances/expenses" className="font-medium text-primary underline-offset-4 hover:underline">
              record an expense
            </Link>
            .
          </>
        ) : (
          "Ask one of Tent of Life's administrators if you need access."
        )}
      </p>
    </div>
  );
}
