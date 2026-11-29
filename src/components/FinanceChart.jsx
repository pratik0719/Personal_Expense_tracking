import { useMemo, useState } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

import { useCurrencyFormatter } from "../context/BrandContext";
import { headlineAmountClass } from "../utils/amountSize";
import { filterByMonth, sumAmounts } from "../utils/finance";

const IN_COLOR = "#34d399";
const OUT_COLOR = "#3b82f6";
const RANGES = [6, 12];

/** Tooltip listing one month's income, expenses and what was left. */
function MonthTooltip({ active, payload, formatCurrency }) {
  if (!active || !payload?.length) return null;
  const item = payload[0].payload;
  const net = item.income - item.expenses;

  return (
    <div className="rounded-[14px] border border-white/10 bg-[#15152f] px-3 py-2 text-[13px] shadow-xl">
      <p className="mb-1 text-muted">{item.fullLabel}</p>
      <p className="flex justify-between gap-6">
        <span style={{ color: IN_COLOR }}>Income</span>
        <span className="money">{formatCurrency(item.income)}</span>
      </p>
      <p className="flex justify-between gap-6">
        <span style={{ color: OUT_COLOR }}>Expense</span>
        <span className="money">{formatCurrency(item.expenses)}</span>
      </p>
      <p className="mt-1 flex justify-between gap-6 border-t border-white/10 pt-1 font-semibold">
        <span>{net < 0 ? "Overspent" : "Saved"}</span>
        <span className={`money ${net < 0 ? "text-down" : "text-up"}`}>{formatCurrency(Math.abs(net))}</span>
      </p>
    </div>
  );
}

/**
 * Monthly income vs expense for the 6 or 12 months ending at the
 * selected month, as paired bars, with totals underneath.
 */
function FinanceChart({ transactions, month, year }) {
  const formatCurrency = useCurrencyFormatter();
  const [range, setRange] = useState(6);

  const data = useMemo(
    () =>
      Array.from({ length: range }, (_, index) => {
        const date = new Date(year, month - (range - 1 - index), 1);
        const monthly = filterByMonth(transactions, date.getMonth(), date.getFullYear());
        return {
          label: date.toLocaleDateString("en-US", { month: "short" }),
          fullLabel: date.toLocaleDateString("en-US", { month: "long", year: "numeric" }),
          income: sumAmounts(monthly, "income"),
          expenses: sumAmounts(monthly, "expense"),
        };
      }),
    [transactions, month, year, range]
  );

  const totalIn = data.reduce((sum, item) => sum + item.income, 0);
  const totalOut = data.reduce((sum, item) => sum + item.expenses, 0);
  const hasData = totalIn > 0 || totalOut > 0;

  return (
    <section className="panel p-5">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-medium text-white/90">Income vs expense · monthly</p>
        <div className="flex gap-1" role="group" aria-label="Months shown">
          {RANGES.map((value) => (
            <button
              key={value}
              type="button"
              aria-pressed={range === value}
              onClick={() => setRange(value)}
              className={`pill px-3 py-1 text-xs ${range === value ? "pill-active" : "text-muted"}`}
            >
              {value}M
            </button>
          ))}
        </div>
      </div>
      <p className={`money mt-2 font-bold ${headlineAmountClass(formatCurrency(totalIn - totalOut))} ${totalIn - totalOut < 0 ? "text-down" : ""}`}>
        {formatCurrency(totalIn - totalOut)}
      </p>
      <p className="mt-1 text-xs text-muted">Net saved over the last {range} months</p>

      {hasData ? (
        <div className="-mx-2 mt-5 h-56 sm:h-64">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }} barGap={2} barCategoryGap={range === 12 ? "18%" : "28%"}>
              <CartesianGrid stroke="rgba(255,255,255,0.06)" vertical={false} />
              <XAxis
                dataKey="label"
                axisLine={false}
                tickLine={false}
                interval={0}
                tick={{ fill: "#9b9bb8", fontSize: range === 12 ? 10 : 12 }}
                dy={6}
              />
              <YAxis
                width={56}
                axisLine={false}
                tickLine={false}
                tick={{ fill: "#9b9bb8", fontSize: 11 }}
                tickFormatter={(value) => formatCurrency(value, { compact: true })}
              />
              <Tooltip cursor={{ fill: "rgba(255,255,255,0.05)" }} content={<MonthTooltip formatCurrency={formatCurrency} />} />
              <Bar dataKey="income" fill={IN_COLOR} radius={[4, 4, 0, 0]} maxBarSize={22} isAnimationActive={false} />
              <Bar dataKey="expenses" fill={OUT_COLOR} radius={[4, 4, 0, 0]} maxBarSize={22} isAnimationActive={false} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <div className="tile mt-5 flex h-44 items-center justify-center px-6 text-center text-sm text-muted">
          Add income or expenses to see your monthly trend.
        </div>
      )}

      <div className="mt-4 grid grid-cols-2 gap-3">
        <div className="tile min-w-0 p-3">
          <p className="flex items-center gap-2 text-xs text-muted">
            <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: IN_COLOR }} /> Income
          </p>
          <p className="money mt-1 truncate font-bold">{formatCurrency(totalIn, { whole: true })}</p>
          <p className="truncate text-xs text-muted">≈ {formatCurrency(totalIn / range, { whole: true })} / month</p>
        </div>
        <div className="tile min-w-0 p-3">
          <p className="flex items-center gap-2 text-xs text-muted">
            <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: OUT_COLOR }} /> Expense
          </p>
          <p className="money mt-1 truncate font-bold">{formatCurrency(totalOut, { whole: true })}</p>
          <p className="truncate text-xs text-muted">≈ {formatCurrency(totalOut / range, { whole: true })} / month</p>
        </div>
      </div>
    </section>
  );
}

export default FinanceChart;
