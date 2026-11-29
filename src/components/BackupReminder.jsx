import { useState } from "react";

import { useBrand } from "../context/BrandContext";
import { getLastBackupAt, isInstalledApp, saveFullBackup } from "../utils/download";

const DAY = 86_400_000;
const REMIND_AFTER_DAYS = 14;
const SNOOZE_DAYS = 3;
const MIN_TRANSACTIONS = 5;
const SNOOZE_KEY = "expenseflowBackupReminderSnoozedUntil";

/**
 * Reminds the user to save a backup when they have data and haven't
 * backed up in two weeks.
 *
 * The app can't tell when it is about to be removed from the iPhone Home
 * Screen (that deletes all its data), so a regular reminder is the only
 * way to make sure a recent backup exists before that happens.
 */
function BackupReminder({ transactions, budgets, loans, accounts }) {
  const { settings } = useBrand();
  // Worked out once when Home opens: whether to remind, and how old the last backup is.
  const [state] = useState(() => {
    const now = Date.now();
    const lastBackup = getLastBackupAt();
    const snoozedUntil = Number(localStorage.getItem(SNOOZE_KEY)) || 0;
    return {
      due: now - lastBackup >= REMIND_AFTER_DAYS * DAY && now >= snoozedUntil,
      lastBackup,
      daysAgo: Math.floor((now - lastBackup) / DAY),
    };
  });
  const [hidden, setHidden] = useState(!state.due);

  if (hidden || transactions.length < MIN_TRANSACTIONS) return null;

  const { lastBackup, daysAgo } = state;
  const snooze = () => {
    localStorage.setItem(SNOOZE_KEY, String(Date.now() + SNOOZE_DAYS * DAY));
    setHidden(true);
  };
  const backUp = async () => {
    if (await saveFullBackup({ transactions, budgets, loans, accounts, currency: settings.currency })) setHidden(true);
  };

  return (
    <section className="panel border-brand/40 p-4" aria-label="Backup reminder">
      <p className="font-semibold">{lastBackup ? "Time for a new backup" : "Back up your data"}</p>
      <p className="mt-1 text-sm text-muted">
        {isInstalledApp()
          ? "Removing this app from your Home Screen deletes everything in it. Save a backup so you can restore it."
          : "Your data is only on this device. Clearing browser data deletes it. Save a backup so you can restore it."}
        {lastBackup ? ` Last backup was ${daysAgo} days ago.` : ""}
      </p>
      <div className="mt-3 flex gap-2">
        <button type="button" onClick={backUp} className="btn-primary flex-1 py-2.5 text-sm">
          Save backup
        </button>
        <button type="button" onClick={snooze} className="pill px-4 text-sm">
          Later
        </button>
      </div>
    </section>
  );
}

export default BackupReminder;
