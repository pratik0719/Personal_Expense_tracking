import { useState } from "react";

import { useBrand } from "../context/BrandContext";
import { accountBalance, accountNetFlow, getPaymentMethodMeta, PAYMENT_METHODS } from "../utils/finance";

/**
 * AccountForm adds or edits a cash, bank or wallet account.
 *
 * The user always types the money that is in the account *right now*.
 * The stored opening balance is worked back from that, so transactions
 * already linked to the account keep adding to / taking from it.
 */
function AccountForm({ initial, transactions, linkedCount = 0, onSubmit, onDelete }) {
  const { settings } = useBrand();
  const isEditing = Boolean(initial);

  const [type, setType] = useState(initial?.type ?? "bank");
  const [name, setName] = useState(initial?.name ?? "");
  const [balance, setBalance] = useState(initial ? String(accountBalance(initial, transactions)) : "");
  const [error, setError] = useState("");

  const meta = getPaymentMethodMeta(type);

  const handleSubmit = (event) => {
    event.preventDefault();
    const value = balance.trim() === "" ? 0 : Number(balance);
    if (!Number.isFinite(value)) return setError("Enter the balance as a number.");

    const net = initial ? accountNetFlow(initial, transactions) : 0;
    onSubmit({
      ...(initial ?? {}),
      type,
      // Name is optional; fall back to the kind so lists stay readable.
      name: name.trim() || meta.label,
      openingBalance: Math.round((value - net) * 100) / 100,
    });
  };

  const handleDelete = () => {
    const linked = linkedCount
      ? ` ${linkedCount} transaction${linkedCount === 1 ? "" : "s"} recorded with it will be kept, but won't count toward any balance.`
      : "";
    if (window.confirm(`Delete "${initial.name}"?${linked}`)) onDelete(initial.id);
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-5">
      <fieldset>
        <legend className="mb-2 text-sm font-semibold text-muted">Type</legend>
        <div className="flex gap-2">
          {PAYMENT_METHODS.map((method) => (
            <button
              key={method.value}
              type="button"
              aria-pressed={type === method.value}
              onClick={() => setType(method.value)}
              className={`pill flex flex-1 items-center justify-center gap-1.5 px-2! py-2.5 ${type === method.value ? "pill-active" : ""}`}
            >
              <span aria-hidden="true">{method.icon}</span>
              {method.label}
            </button>
          ))}
        </div>
      </fieldset>

      <div>
        <label htmlFor="account-name" className="mb-2 block text-sm font-semibold text-muted">
          {meta.label} name <span className="font-normal text-faint">(optional)</span>
        </label>
        <input
          id="account-name"
          type="text"
          maxLength="60"
          value={name}
          onChange={(event) => setName(event.target.value)}
          placeholder={meta.namePlaceholder || "e.g. Cash in hand"}
          className="field"
        />
      </div>

      <div className="tile px-4 py-4 text-center">
        <label htmlFor="account-balance" className="text-xs font-semibold tracking-wide text-muted uppercase">
          Balance now ({settings.currency})
        </label>
        <input
          id="account-balance"
          type="number"
          inputMode="decimal"
          step="0.01"
          value={balance}
          onChange={(event) => {
            setBalance(event.target.value);
            setError("");
          }}
          placeholder="0.00"
          aria-invalid={Boolean(error)}
          className="money mt-1 w-full bg-transparent text-center text-4xl! font-bold outline-none placeholder:text-white/20"
        />
        <p className="mt-2 text-xs text-faint">
          {isEditing
            ? "Correct this if it doesn't match your real balance."
            : "How much is in it today. Income you record adds to it, expenses take from it."}
        </p>
      </div>

      {error && (
        <p role="alert" className="rounded-2xl bg-down/10 px-4 py-3 text-sm font-medium text-down">
          {error}
        </p>
      )}

      <div className="flex flex-col-reverse gap-3 pt-1 sm:flex-row">
        {isEditing && onDelete && (
          <button type="button" onClick={handleDelete} className="rounded-full px-5 py-3 text-sm font-semibold text-down transition hover:bg-down/10 sm:mr-auto">
            Delete
          </button>
        )}
        <button type="submit" className="btn-primary w-full sm:w-auto sm:flex-1">
          {isEditing ? "Save changes" : `Add ${meta.label.toLowerCase()}`}
        </button>
      </div>
    </form>
  );
}

export default AccountForm;
