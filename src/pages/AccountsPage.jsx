import { useState } from "react";

import AccountForm from "../components/AccountForm";
import BottomSheet from "../components/BottomSheet";
import { InfoIcon, PlusIcon } from "../components/Icons";
import PageHeader from "../components/PageHeader";
import { useCurrencyFormatter } from "../context/BrandContext";
import { headlineAmountClass } from "../utils/amountSize";
import {
  accountBalance,
  filterByMonth,
  getPaymentMethodMeta,
  MONTH_NAMES,
  PAYMENT_METHODS,
  sumAmounts,
  totalBalance,
} from "../utils/finance";

/**
 * Accounts: cash, bank and wallet balances.
 *
 * Each balance is calculated from the opening balance plus income
 * received into the account minus expenses paid from it.
 */
function AccountsPage({ accounts, transactions, addAccount, updateAccount, deleteAccount }) {
  const formatCurrency = useCurrencyFormatter();
  // null = closed, { mode: "add" } or { mode: "edit", account }
  const [sheet, setSheet] = useState(null);
  const close = () => setSheet(null);

  const today = new Date();
  const linked = (account) => transactions.filter((transaction) => transaction.accountId === account.id);
  const monthLinked = filterByMonth(
    transactions.filter((transaction) => accounts.some((account) => account.id === transaction.accountId)),
    today.getMonth(),
    today.getFullYear()
  );
  const unlinkedCount = transactions.filter(
    (transaction) => !accounts.some((account) => account.id === transaction.accountId)
  ).length;

  const total = totalBalance(accounts, transactions);
  // Group by kind: Cash, then Bank, then Wallet.
  const sorted = PAYMENT_METHODS.flatMap((method) => accounts.filter((account) => account.type === method.value));

  const addButton = (
    <button type="button" onClick={() => setSheet({ mode: "add" })} className="pill flex items-center gap-1.5 px-3 py-2 text-xs lg:text-sm">
      <PlusIcon className="h-4 w-4" /> New
    </button>
  );

  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader title="Accounts" subtitle="Cash, bank and wallet balances" action={addButton} />

      <div className="space-y-5 px-4 pt-4 sm:px-6 lg:px-8">
        {accounts.length === 0 ? (
          <section className="panel px-6 py-12 text-center">
            <p className="text-lg font-bold">No accounts yet</p>
            <p className="mx-auto mt-2 max-w-sm text-sm text-muted">
              Add your cash, bank accounts and wallets like eSewa or Khalti with the amount in each. Expenses paid from
              an account take from its balance and income into it adds to it, automatically.
            </p>
            <button type="button" onClick={() => setSheet({ mode: "add" })} className="btn-primary mt-6 px-6 text-sm">
              Add your first account
            </button>
          </section>
        ) : (
          <>
            <section className="panel p-5">
              <p className="text-sm font-medium text-white/90">Total balance</p>
              <p className={`money mt-2 font-bold ${headlineAmountClass(formatCurrency(total))} ${total < 0 ? "text-down" : ""}`}>{formatCurrency(total)}</p>
              <p className="mt-1 text-xs text-muted">Across {accounts.length} account{accounts.length === 1 ? "" : "s"}</p>

              <div className="mt-4 grid grid-cols-2 gap-3">
                <div className="tile min-w-0 p-3">
                  <p className="text-xs text-muted">In · {MONTH_NAMES[today.getMonth()]}</p>
                  <p className="money mt-1 truncate font-bold text-up">{formatCurrency(sumAmounts(monthLinked, "income"), { whole: true })}</p>
                </div>
                <div className="tile min-w-0 p-3">
                  <p className="text-xs text-muted">Out · {MONTH_NAMES[today.getMonth()]}</p>
                  <p className="money mt-1 truncate font-bold text-down">{formatCurrency(sumAmounts(monthLinked, "expense"), { whole: true })}</p>
                </div>
              </div>

              {unlinkedCount > 0 && (
                <p className="mt-4 flex items-start gap-1.5 text-xs text-muted">
                  <InfoIcon className="mt-px h-3.5 w-3.5 shrink-0" />
                  {unlinkedCount} transaction{unlinkedCount === 1 ? " isn't" : "s aren't"} linked to an account, so{" "}
                  {unlinkedCount === 1 ? "it doesn't" : "they don't"} change these balances. Edit one and pick an account to include it.
                </p>
              )}
            </section>

            <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {sorted.map((account) => {
                const meta = getPaymentMethodMeta(account.type);
                const balance = accountBalance(account, transactions);
                const count = linked(account).length;
                return (
                  <li key={account.id}>
                    <button
                      type="button"
                      onClick={() => setSheet({ mode: "edit", account })}
                      className="panel flex w-full items-center gap-3 p-4 text-left transition hover:brightness-110"
                    >
                      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-line bg-white/[0.06] text-lg" aria-hidden="true">
                        {meta.icon}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-semibold text-white">{account.name}</span>
                        <span className="mt-0.5 block truncate text-xs text-muted">
                          {meta.label} · {count} transaction{count === 1 ? "" : "s"}
                        </span>
                      </span>
                      <span className={`money shrink-0 font-bold ${balance < 0 ? "text-down" : ""}`}>
                        {formatCurrency(balance, { whole: true })}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </div>

      <BottomSheet open={Boolean(sheet)} onClose={close} title={sheet?.mode === "edit" ? "Edit account" : "New account"}>
        {sheet && (
          <AccountForm
            key={sheet.mode === "edit" ? sheet.account.id : "new"}
            initial={sheet.mode === "edit" ? sheet.account : undefined}
            transactions={transactions}
            linkedCount={sheet.mode === "edit" ? linked(sheet.account).length : 0}
            onSubmit={(account) => {
              if (sheet.mode === "edit") updateAccount(account);
              else addAccount(account);
              close();
            }}
            onDelete={(id) => {
              deleteAccount(id);
              close();
            }}
          />
        )}
      </BottomSheet>
    </div>
  );
}

export default AccountsPage;
