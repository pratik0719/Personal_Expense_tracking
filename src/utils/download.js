import { getPaymentMethodMeta, sortByDate, todayISO, transactionAccountName } from "./finance";

/* ---------- Full backup ---------- */

const LAST_BACKUP_KEY = "expenseflowLastBackupAt";

/** When the user last saved a full backup on this device (ms), or 0. */
export const getLastBackupAt = () => Number(localStorage.getItem(LAST_BACKUP_KEY)) || 0;

/** True when the app runs from the Home Screen rather than a browser tab. */
export const isInstalledApp = () =>
  window.matchMedia?.("(display-mode: standalone)").matches || window.navigator.standalone === true;

/**
 * Saves a full backup file of all data.
 *
 * Home Screen apps on iPhone can't reliably download files, so where the
 * Share sheet accepts files it is used instead ("Save to Files",
 * iCloud Drive, AirDrop…). Elsewhere the file downloads as usual.
 *
 * Resolves true once the backup was handed over, false if the user
 * closed the Share sheet without saving.
 */
export const saveFullBackup = async ({ transactions, budgets, loans, accounts, currency }) => {
  // The currency is saved too, so restoring never mixes up NPR and USD amounts.
  const backup = { app: "ExpenseFlow", version: 3, exportedAt: new Date().toISOString(), currency, transactions, budgets, loans, accounts };
  const content = JSON.stringify(backup, null, 2);
  const filename = `expenseflow-backup-${todayISO()}.json`;

  const file = typeof File === "function" ? new File([content], filename, { type: "application/json" }) : null;
  const isTouchDevice = window.matchMedia?.("(pointer: coarse)").matches;
  if (file && isTouchDevice && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: "ExpenseFlow backup" });
    } catch (error) {
      if (error?.name === "AbortError") return false;
      // Sharing failed for another reason: fall back to a normal download.
      downloadFile(content, filename, "application/json");
    }
  } else {
    downloadFile(content, filename, "application/json");
  }

  localStorage.setItem(LAST_BACKUP_KEY, String(Date.now()));
  return true;
};

/** Triggers a browser download of text content. */
export const downloadFile = (content, filename, type) => {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};

/** Quotes a CSV cell so commas, quotes and newlines survive. */
const csvCell = (value) => `"${String(value ?? "").replaceAll('"', '""')}"`;

/** Downloads transactions as a spreadsheet-friendly CSV file. */
export const downloadTransactionsCsv = (transactions, filename, accounts = []) => {
  const header = ["Date", "Type", "Category", "Description", "Payment method", "Account name", "Amount"];
  const rows = sortByDate(transactions).map((transaction) =>
    [
      transaction.date,
      transaction.type,
      transaction.category,
      transaction.description,
      getPaymentMethodMeta(transaction.paymentMethod)?.label ?? "",
      transactionAccountName(transaction, accounts),
      transaction.amount,
    ]
      .map(csvCell)
      .join(",")
  );
  // The BOM lets Excel detect UTF-8 so non-English notes display correctly.
  downloadFile(`﻿${[header.join(","), ...rows].join("\n")}`, filename, "text/csv;charset=utf-8");
};
