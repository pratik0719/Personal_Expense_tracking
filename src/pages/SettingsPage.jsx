import { useRef, useState } from "react";
import { Link } from "react-router-dom";

import fallbackLogo from "../assets/app-logo.png";
import BottomSheet from "../components/BottomSheet";
import CurrencyChangeForm from "../components/CurrencyChangeForm";
import { WalletIcon } from "../components/Icons";
import PageHeader from "../components/PageHeader";
import { DEFAULT_SETTINGS, useBrand, useCurrencyFormatter } from "../context/BrandContext";
import { downloadTransactionsCsv, getLastBackupAt, saveFullBackup } from "../utils/download";
import { convertAllData, formatShortDate, isValidAccount, isValidBudget, isValidLoan, isValidTransaction, toISODate, todayISO } from "../utils/finance";

const CURRENCIES = [
  ["NPR", "Nepalese Rupee"], ["USD", "US Dollar"], ["EUR", "Euro"],
  ["GBP", "British Pound"], ["INR", "Indian Rupee"], ["CAD", "Canadian Dollar"],
  ["AUD", "Australian Dollar"], ["JPY", "Japanese Yen"],
];
const COLORS = ["#6c5ce7", "#3b82f6", "#14b8a6", "#f97316", "#ec4899", "#8b5cf6"];

/** App identity, display preferences and data backup tools. */
function SettingsPage({ transactions, budgets, loans, accounts, replaceAllData }) {
  const { settings, setSettings } = useBrand();
  const formatCurrency = useCurrencyFormatter();
  const [notice, setNotice] = useState({ text: "", tone: "ok" });
  const logoInput = useRef(null);
  const backupInput = useRef(null);
  // "Delete all data" popup: null = closed, "ask" = offer a backup first, "saved" = backup done.
  const [deleteStep, setDeleteStep] = useState(null);
  const [lastBackupAt, setLastBackupAt] = useState(getLastBackupAt);
  // Currency the user picked, waiting for "convert" or "just the symbol".
  const [pendingCurrency, setPendingCurrency] = useState(null);

  const say = (text, tone = "ok") => setNotice({ text, tone });

  const update = (key, value) => {
    setSettings((current) => ({ ...current, [key]: value }));
    say("Saved on this device.");
  };

  // Keep uploaded logos small so the browser can reliably persist them locally.
  const handleLogo = (event) => {
    const [file] = event.target.files || [];
    event.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) return say("Choose an image file for the logo.", "error");
    if (file.size > 500 * 1024) return say("Logo must be 500 KB or smaller.", "error");

    const reader = new FileReader();
    reader.onload = () => update("logo", reader.result);
    reader.onerror = () => say("The selected image could not be read.", "error");
    reader.readAsDataURL(file);
  };

  const exportCsv = () => {
    downloadTransactionsCsv(transactions, `transactions-${todayISO()}.csv`, accounts);
    say(`Exported ${transactions.length} transactions.`);
  };

  /** Saves a backup file; resolves true if it was saved. */
  const backUp = async () => {
    const saved = await saveFullBackup({ transactions, budgets, loans, accounts, currency: settings.currency });
    if (saved) setLastBackupAt(getLastBackupAt());
    return saved;
  };

  const exportBackup = async () => {
    if (await backUp()) say("Backup saved. Keep the file somewhere safe, like Files or iCloud Drive.");
  };

  const hasData = transactions.length + budgets.length + loans.length + accounts.length > 0;

  const chooseCurrency = (currency) => {
    if (currency === settings.currency) return;
    // Nothing to convert yet: just switch.
    if (!hasData) return update("currency", currency);
    setPendingCurrency(currency);
  };

  const convertCurrency = (rate) => {
    const from = settings.currency;
    replaceAllData(convertAllData({ transactions, budgets, loans, accounts }, rate, pendingCurrency));
    setSettings((current) => ({ ...current, currency: pendingCurrency }));
    say(`All amounts converted from ${from} to ${pendingCurrency}.`);
    setPendingCurrency(null);
  };

  const restoreBackup = async (event) => {
    const [file] = event.target.files || [];
    event.target.value = "";
    if (!file) return;

    try {
      const data = JSON.parse(await file.text());
      if (!Array.isArray(data?.transactions) || !Array.isArray(data?.budgets)) throw new Error("Wrong format");

      const restored = {
        transactions: data.transactions.filter(isValidTransaction),
        budgets: data.budgets.filter(isValidBudget),
        // Older backups (version 1) have no loans.
        loans: Array.isArray(data.loans) ? data.loans.filter(isValidLoan) : [],
        // Backups before version 3 have no accounts.
        accounts: Array.isArray(data.accounts) ? data.accounts.filter(isValidAccount) : [],
      };

      // Backups record their currency (older ones don't); the amounts in it are in that currency.
      const backupCurrency = CURRENCIES.some(([code]) => code === data.currency) ? data.currency : null;
      const switchesCurrency = backupCurrency && backupCurrency !== settings.currency;

      const message = `Replace your current data with ${restored.transactions.length} transactions, ${restored.budgets.length} budgets, ${restored.loans.length} loans and ${restored.accounts.length} accounts from this backup?${
        switchesCurrency ? ` The backup is in ${backupCurrency}, so the currency will change to ${backupCurrency}.` : ""
      }`;
      if (!window.confirm(message)) return;

      replaceAllData(restored);
      if (switchesCurrency) setSettings((current) => ({ ...current, currency: backupCurrency }));
      say("Backup restored.");
    } catch {
      say("That file is not a valid backup.", "error");
    }
  };

  const backUpBeforeDelete = async () => {
    if (await backUp()) setDeleteStep("saved");
  };

  const deleteEverything = () => {
    replaceAllData({ transactions: [], budgets: [], loans: [], accounts: [] });
    setDeleteStep(null);
    say("All data deleted.");
  };

  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader title="Settings" subtitle="Saved on this device" action={<span />} />

      <div className="space-y-5 px-4 pt-4 sm:px-6 lg:px-8">
        {notice.text && (
          <p aria-live="polite" className={`rounded-2xl px-4 py-3 text-sm font-medium ${notice.tone === "error" ? "bg-down/10 text-down" : "bg-up/10 text-up"}`}>
            {notice.text}
          </p>
        )}

        {/* Phones have no Accounts tab, so this is the way in from Settings. */}
        <Link to="/accounts" className="panel flex items-center gap-3 p-4 transition hover:brightness-110 lg:hidden">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-line bg-white/[0.06] text-muted" aria-hidden="true">
            <WalletIcon />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block font-semibold text-white">Accounts</span>
            <span className="mt-0.5 block text-xs text-muted">
              {accounts.length > 0
                ? `${accounts.length} account${accounts.length === 1 ? "" : "s"} · cash, bank and wallet balances`
                : "Add cash, bank and wallet balances"}
            </span>
          </span>
          <span className="text-xl text-muted" aria-hidden="true">›</span>
        </Link>

        {/* Storage */}
        <section className="panel p-5">
          <h2 className="text-lg font-bold">Your data stays on this device</h2>
          <p className="mt-1 text-sm text-muted">
            No account or internet needed — everything is saved privately in this browser and works offline. It isn&apos;t
            shared between devices, and clearing this site&apos;s browser data deletes it, so download a backup now and then.
          </p>
          <p className="tile mt-3 px-4 py-3 text-sm text-white/90">
            <span className="font-semibold">On iPhone:</span> removing this app from your Home Screen deletes all its data,
            and adding it again starts empty. Save a backup first, then use <span className="font-semibold">Restore from backup</span>{" "}
            after adding it back.
          </p>
        </section>

        <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,0.85fr)]">
          {/* Appearance */}
          <section className="panel space-y-5 p-5">
            <h2 className="text-lg font-bold">Appearance</h2>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="brand-name" className="mb-2 block text-sm font-semibold text-muted">App name</label>
                <input id="brand-name" maxLength="32" value={settings.appName} onChange={(event) => update("appName", event.target.value)} className="field" />
              </div>
              <div>
                <label htmlFor="brand-tagline" className="mb-2 block text-sm font-semibold text-muted">Tagline</label>
                <input id="brand-tagline" maxLength="48" value={settings.tagline} onChange={(event) => update("tagline", event.target.value)} className="field" />
              </div>
            </div>

            <div>
              <label htmlFor="brand-currency" className="mb-2 block text-sm font-semibold text-muted">Currency</label>
              <select id="brand-currency" value={settings.currency} onChange={(event) => chooseCurrency(event.target.value)} className="field">
                {CURRENCIES.map(([code, name]) => (
                  <option key={code} value={code}>{code} — {name}</option>
                ))}
              </select>
              <p className="mt-2 text-xs text-faint">Changing it lets you convert all amounts at the exchange rate.</p>
            </div>

            <fieldset>
              <legend className="mb-3 text-sm font-semibold text-muted">Accent colour</legend>
              <div className="flex flex-wrap items-center gap-3">
                {COLORS.map((color) => (
                  <button
                    key={color}
                    type="button"
                    aria-label={`Use ${color} accent`}
                    aria-pressed={settings.accent === color}
                    onClick={() => update("accent", color)}
                    style={{ backgroundColor: color }}
                    className={`h-10 w-10 rounded-full ring-offset-2 ring-offset-[#121230] transition ${settings.accent === color ? "ring-2 ring-white" : ""}`}
                  />
                ))}
                <label className="flex items-center gap-2 text-sm text-muted">
                  Custom
                  <input aria-label="Choose custom accent colour" type="color" value={settings.accent} onChange={(event) => update("accent", event.target.value)} className="h-10 w-12 cursor-pointer rounded border-0 bg-transparent" />
                </label>
              </div>
            </fieldset>

            <div>
              <span className="mb-2 block text-sm font-semibold text-muted">Logo</span>
              <div className="flex items-center gap-3">
                <img src={settings.logo || fallbackLogo} alt="" className="h-12 w-12 rounded-full border border-line bg-black object-cover" />
                <button type="button" onClick={() => logoInput.current?.click()} className="pill">Upload</button>
                {settings.logo && (
                  <button type="button" onClick={() => update("logo", "")} className="rounded-full px-3 py-2 text-sm font-semibold text-down hover:bg-down/10">Remove</button>
                )}
                <input ref={logoInput} type="file" accept="image/*" onChange={handleLogo} className="sr-only" tabIndex={-1} />
              </div>
              <p className="mt-2 text-xs text-faint">Image up to 500 KB.</p>
            </div>

            <div className="tile flex items-center justify-between gap-3 p-4">
              <div className="min-w-0">
                <p className="text-xs text-muted">Preview</p>
                <p className="money truncate text-xl font-bold">{formatCurrency(1234.5)}</p>
              </div>
              <span className="pill pill-active shrink-0">Selected</span>
            </div>

            <button
              type="button"
              onClick={() => {
                setSettings(DEFAULT_SETTINGS);
                say("Appearance restored to defaults.");
              }}
              className="text-sm font-semibold text-muted underline underline-offset-4 hover:text-white"
            >
              Restore defaults
            </button>
          </section>

          {/* Data */}
          <section className="panel space-y-5 p-5">
            <div>
              <h2 className="text-lg font-bold">Your data</h2>
              <p className="mt-1 text-sm text-muted">
                {transactions.length} transactions · {budgets.length} budgets · {loans.length} loans · {accounts.length} accounts saved on this device.
              </p>
              <p className="mt-1 text-xs text-faint">
                {lastBackupAt ? `Last backup: ${formatShortDate(toISODate(new Date(lastBackupAt)))}` : "No backup saved yet."}
              </p>
            </div>

            <div className="grid gap-3">
              <button type="button" onClick={exportCsv} disabled={transactions.length === 0} className="pill py-3 disabled:opacity-40">
                Export transactions (CSV)
              </button>
              <button type="button" onClick={exportBackup} className="pill py-3">
                Save full backup
              </button>
              <button type="button" onClick={() => backupInput.current?.click()} className="pill py-3">
                Restore from backup…
              </button>
              <input ref={backupInput} type="file" accept="application/json,.json" onChange={restoreBackup} className="sr-only" tabIndex={-1} />
            </div>

            <div className="border-t border-line pt-5">
              <button
                type="button"
                onClick={() => setDeleteStep("ask")}
                disabled={!hasData}
                className="w-full rounded-full px-4 py-3 text-sm font-semibold text-down transition hover:bg-down/10 disabled:opacity-40"
              >
                Delete all data
              </button>
            </div>
          </section>
        </div>
      </div>

      <BottomSheet open={Boolean(pendingCurrency)} onClose={() => setPendingCurrency(null)} title={`Switch to ${pendingCurrency ?? ""}`}>
        {pendingCurrency && (
          <CurrencyChangeForm
            key={pendingCurrency}
            from={settings.currency}
            to={pendingCurrency}
            onConvert={convertCurrency}
            onSymbolOnly={() => {
              update("currency", pendingCurrency);
              setPendingCurrency(null);
            }}
            onCancel={() => setPendingCurrency(null)}
          />
        )}
      </BottomSheet>

      <BottomSheet open={Boolean(deleteStep)} onClose={() => setDeleteStep(null)} title="Delete all data?">
        {deleteStep === "saved" ? (
          <div className="space-y-5">
            <p className="rounded-2xl bg-up/10 px-4 py-3 text-sm font-medium text-up">
              Backup saved. You can bring everything back later with Restore from backup.
            </p>
            <p className="text-sm text-muted">Delete all transactions, budgets, loans and accounts from this device now?</p>
            <div className="flex flex-col-reverse gap-3 sm:flex-row">
              <button type="button" onClick={() => setDeleteStep(null)} className="pill py-3 sm:flex-1">
                Cancel
              </button>
              <button type="button" onClick={deleteEverything} className="w-full rounded-full bg-down px-5 py-3 text-sm font-semibold text-white sm:flex-1">
                Delete everything
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-5">
            <p className="text-sm text-muted">
              This removes {transactions.length} transactions, {budgets.length} budgets, {loans.length} loans and{" "}
              {accounts.length} accounts from this device. It can&apos;t be undone.
            </p>
            <p className="tile px-4 py-3 text-sm text-white/90">
              Save a backup first so you can restore your data later.
            </p>
            <div className="grid gap-3">
              <button type="button" onClick={backUpBeforeDelete} className="btn-primary w-full">
                Save backup first
              </button>
              <button type="button" onClick={deleteEverything} className="w-full rounded-full px-4 py-3 text-sm font-semibold text-down transition hover:bg-down/10">
                Delete without backup
              </button>
              <button type="button" onClick={() => setDeleteStep(null)} className="pill py-3">
                Cancel
              </button>
            </div>
          </div>
        )}
      </BottomSheet>
    </div>
  );
}

export default SettingsPage;
