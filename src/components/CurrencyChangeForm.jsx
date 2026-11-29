import { useEffect, useState } from "react";

const RATES_URL = "https://open.er-api.com/v6/latest/";

const format = (amount, currency) =>
  new Intl.NumberFormat(["NPR", "INR"].includes(currency) ? "en-IN" : "en-US", { style: "currency", currency }).format(amount);

/** Up to 6 significant digits, without trailing zeros: 133.7, 0.00748. */
const tidy = (value) => String(Number(value.toPrecision(6)));

/**
 * Shown when the user picks a new currency. Converts every stored amount
 * at an exchange rate (fetched when online, always editable), or just
 * switches the symbol for someone who picked the wrong currency at first.
 *
 * The rate is asked for in whichever direction gives a number above 1,
 * the way people usually quote it: "1 USD = 133.7 NPR" rather than
 * "1 NPR = 0.00748 USD".
 */
function CurrencyChangeForm({ from, to, onConvert, onSymbolOnly, onCancel }) {
  const [value, setValue] = useState("");
  // true: the field means "1 {to} = value {from}"; false: "1 {from} = value {to}".
  const [inverse, setInverse] = useState(false);
  const [status, setStatus] = useState("loading");
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    // Only the two currency codes are sent; no personal data.
    fetch(`${RATES_URL}${from}`)
      .then((response) => response.json())
      .then((data) => {
        const rate = Number(data?.rates?.[to]);
        if (cancelled) return;
        if (data?.result !== "success" || !(rate > 0)) throw new Error("No rate");
        setInverse(rate < 1);
        setValue(tidy(rate < 1 ? 1 / rate : rate));
        setStatus("ok");
      })
      .catch(() => !cancelled && setStatus("offline"));
    return () => {
      cancelled = true;
    };
  }, [from, to]);

  const number = Number(value);
  const rate = number > 0 ? (inverse ? 1 / number : number) : 0;
  const example = 1000;

  const handleConvert = () => {
    if (!(rate > 0)) return setError("Enter an exchange rate greater than 0.");
    onConvert(rate);
  };

  return (
    <div className="space-y-5">
      <p className="text-sm text-muted">
        Convert all your amounts (transactions, budgets, loans and account balances) from {from} to {to}?
      </p>

      <div className="tile px-4 py-4">
        <label htmlFor="exchange-rate" className="text-xs font-semibold tracking-wide text-muted uppercase">
          Exchange rate
        </label>
        <div className="mt-2 flex items-center gap-2 text-lg font-semibold">
          <span className="shrink-0">1 {inverse ? to : from} =</span>
          <input
            id="exchange-rate"
            type="number"
            inputMode="decimal"
            min="0"
            step="any"
            value={value}
            onChange={(event) => {
              setValue(event.target.value);
              setError("");
            }}
            placeholder={status === "loading" ? "Loading…" : "0"}
            aria-invalid={Boolean(error)}
            className="field money min-w-0 flex-1 text-lg"
          />
          <span className="shrink-0">{inverse ? from : to}</span>
        </div>
        <button
          type="button"
          onClick={() => {
            setInverse(!inverse);
            if (number > 0) setValue(tidy(1 / number));
          }}
          className="mt-2 text-xs font-semibold text-brand"
        >
          Enter as 1 {inverse ? from : to} instead
        </button>
        <p className="mt-2 text-xs text-faint">
          {status === "loading" && "Getting today's rate…"}
          {status === "ok" && "Today's rate. Change it if your bank uses a different one."}
          {status === "offline" && "Couldn't get today's rate (are you offline?). Enter it yourself."}
        </p>
      </div>

      {rate > 0 && (
        <p className="text-center text-sm text-muted">
          e.g. <span className="money text-white">{format(example, from)}</span> becomes{" "}
          <span className="money text-white">{format(example * rate, to)}</span>
        </p>
      )}

      {error && (
        <p role="alert" className="rounded-2xl bg-down/10 px-4 py-3 text-sm font-medium text-down">
          {error}
        </p>
      )}

      <div className="grid gap-3">
        <button type="button" onClick={handleConvert} disabled={status === "loading" && !value} className="btn-primary w-full disabled:opacity-50">
          Convert to {to}
        </button>
        <button type="button" onClick={onSymbolOnly} className="pill py-3">
          Just change the symbol (no conversion)
        </button>
        <button type="button" onClick={onCancel} className="rounded-full px-4 py-3 text-sm font-semibold text-muted hover:text-white">
          Cancel
        </button>
      </div>
      <p className="text-xs text-faint">Tip: save a backup first. Converting back later may differ by a few paisa or cents due to rounding.</p>
    </div>
  );
}

export default CurrencyChangeForm;
