import { useMemo, useState } from 'react';
import { Download, Printer } from 'lucide-react';
import {
  DateRangeKey,
  Expense,
  Product,
  Purchase,
  Sale,
} from '../types';
import {
  computeCategoryStats,
  computeFinancialSummary,
  isDateInRange,
} from '../utils/calculations';
import { exportToCsv, formatCurrency, formatDate } from '../utils/storage';

interface ReportsViewProps {
  products: Product[];
  sales: Sale[];
  purchases: Purchase[];
  expenses: Expense[];
  currency: string;
  shopName: string;
  onNotify: (type: 'success' | 'error' | 'warning' | 'info', message: string) => void;
}

type ReportTab = 'pnl' | 'sales' | 'purchases' | 'expenses' | 'categories';

const RANGE_OPTIONS: { key: DateRangeKey; label: string }[] = [
  { key: 'today', label: 'Today' },
  { key: '7d', label: '7 Days' },
  { key: '30d', label: '30 Days' },
  { key: 'month', label: 'This Month' },
  { key: 'all', label: 'All Time' },
];

export function ReportsView({
  products,
  sales,
  purchases,
  expenses,
  currency,
  shopName,
  onNotify,
}: ReportsViewProps) {
  const [range, setRange] = useState<DateRangeKey>('30d');
  const [tab, setTab] = useState<ReportTab>('pnl');

  const summary = useMemo(
    () => computeFinancialSummary(products, sales, purchases, expenses, range),
    [products, sales, purchases, expenses, range]
  );

  const filteredSales = useMemo(
    () =>
      sales
        .filter((s) => isDateInRange(s.date, range))
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()),
    [sales, range]
  );

  const filteredPurchases = useMemo(
    () =>
      purchases
        .filter((p) => isDateInRange(p.date, range))
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()),
    [purchases, range]
  );

  const filteredExpenses = useMemo(
    () =>
      expenses
        .filter((e) => isDateInRange(e.date, range))
        .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()),
    [expenses, range]
  );

  const categoryStats = useMemo(
    () => computeCategoryStats(products, filteredSales),
    [products, filteredSales]
  );

  const grossSalesBeforeDiscounts = filteredSales.reduce((s, x) => s + x.subtotal, 0);
  const netRevenueExTax = filteredSales.reduce((s, x) => s + (x.subtotal - x.discountAmount), 0);

  const expenseByCategory = useMemo(() => {
    const map = new Map<string, number>();
    for (const e of filteredExpenses) {
      map.set(e.category, (map.get(e.category) ?? 0) + e.amount);
    }
    return Array.from(map.entries()).sort((a, b) => b[1] - a[1]);
  }, [filteredExpenses]);

  const rangeLabel = RANGE_OPTIONS.find((r) => r.key === range)?.label ?? 'All Time';

  const handleExportActiveReport = () => {
    if (tab === 'pnl') {
      exportToCsv(
        `profit-loss-${range}.csv`,
        ['Line Item', 'Amount'],
        [
          ['Gross Sales (Before Discounts)', grossSalesBeforeDiscounts.toFixed(2)],
          ['Less: Discounts Given', (-summary.totalDiscounts).toFixed(2)],
          ['Net Sales Revenue (Excl. Tax)', netRevenueExTax.toFixed(2)],
          ['Less: Cost of Goods Sold (COGS)', (-summary.totalCogs).toFixed(2)],
          ['Gross Profit', summary.grossProfit.toFixed(2)],
          ['Less: Operating Expenses', (-summary.totalExpenses).toFixed(2)],
          ['Net Profit', summary.netProfit.toFixed(2)],
          ['Net Profit Margin (%)', summary.profitMargin.toFixed(2)],
          ['Sales Tax Collected', summary.totalTaxCollected.toFixed(2)],
          ['Total Stock Purchases', summary.totalPurchases.toFixed(2)],
        ]
      );
      onNotify('success', 'Profit & Loss CSV exported.');
      return;
    }

    if (tab === 'sales') {
      if (filteredSales.length === 0) return onNotify('warning', 'No sales in this period.');
      exportToCsv(
        `sales-report-${range}.csv`,
        ['Invoice', 'Date', 'Customer', 'Subtotal', 'Discount', 'Tax', 'Total', 'COGS', 'Gross Profit'],
        filteredSales.map((s) => [
          s.invoiceNumber,
          s.date,
          s.customerName,
          s.subtotal.toFixed(2),
          s.discountAmount.toFixed(2),
          s.taxAmount.toFixed(2),
          s.total.toFixed(2),
          s.totalCost.toFixed(2),
          s.grossProfit.toFixed(2),
        ])
      );
      onNotify('success', 'Sales report CSV exported.');
      return;
    }

    if (tab === 'purchases') {
      if (filteredPurchases.length === 0)
        return onNotify('warning', 'No purchases in this period.');
      exportToCsv(
        `purchases-report-${range}.csv`,
        ['Reference', 'Date', 'Supplier', 'Product', 'Qty', 'Unit Cost', 'Total Cost', 'Status'],
        filteredPurchases.map((p) => [
          p.referenceNumber,
          p.date,
          p.supplierName,
          p.productName,
          p.quantity,
          p.unitCost.toFixed(2),
          p.totalCost.toFixed(2),
          p.paymentStatus,
        ])
      );
      onNotify('success', 'Purchases report CSV exported.');
      return;
    }

    if (tab === 'expenses') {
      if (filteredExpenses.length === 0) return onNotify('warning', 'No expenses in this period.');
      exportToCsv(
        `expenses-report-${range}.csv`,
        ['Date', 'Category', 'Description', 'Payment Method', 'Amount'],
        filteredExpenses.map((e) => [
          e.date,
          e.category,
          e.description,
          e.paymentMethod,
          e.amount.toFixed(2),
        ])
      );
      onNotify('success', 'Expenses report CSV exported.');
      return;
    }

    exportToCsv(
      `category-performance-${range}.csv`,
      [
        'Category',
        'Products',
        'Units in Stock',
        'Stock Cost Value',
        'Stock Retail Value',
        'Units Sold',
        'Sales Revenue',
        'Gross Profit',
      ],
      categoryStats.map((c) => [
        c.category,
        c.productCount,
        c.stockUnits,
        c.stockCostValue.toFixed(2),
        c.stockRetailValue.toFixed(2),
        c.unitsSold,
        c.revenue.toFixed(2),
        c.grossProfit.toFixed(2),
      ])
    );
    onNotify('success', 'Category report CSV exported.');
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 no-print">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            Financial Reports
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Sales, purchases, operating expenses, stock valuation, and profit & loss statements.
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={handleExportActiveReport}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-white border border-slate-200 text-sm font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            <Download className="h-4 w-4" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#0F5257] text-white text-sm font-medium hover:bg-[#0B3F43] whitespace-nowrap shrink-0"
          >
            <Printer className="h-4 w-4" />
            Print Report
          </button>
        </div>
      </div>

      {/* Period & Report Tab Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 no-print">
        <div className="flex items-center gap-1 p-1 bg-white border border-slate-200 rounded-lg overflow-x-auto max-w-full">
          {(
            [
              { key: 'pnl', label: 'Profit & Loss' },
              { key: 'sales', label: 'Sales' },
              { key: 'purchases', label: 'Purchases' },
              { key: 'expenses', label: 'Expenses' },
              { key: 'categories', label: 'Categories & Stock' },
            ] as { key: ReportTab; label: string }[]
          ).map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => setTab(item.key)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                tab === item.key ? 'bg-[#0F5257] text-white' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1 p-1 bg-white border border-slate-200 rounded-lg overflow-x-auto max-w-full">
          {RANGE_OPTIONS.map((opt) => (
            <button
              key={opt.key}
              type="button"
              onClick={() => setRange(opt.key)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                range === opt.key ? 'bg-slate-900 text-white' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Printable Report Sheet */}
      <div className="print-only-container space-y-6">
        {/* Print-only heading */}
        <div className="hidden print:block pb-4 border-b border-slate-300">
          <h1 className="text-2xl font-bold text-slate-900">{shopName} — Financial Report</h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Period: {rangeLabel} · Generated {new Date().toLocaleString('en-US')}
          </p>
        </div>

        {/* Summary Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white rounded-xl border border-slate-200 p-4">
            <p className="text-xs text-slate-500">Total Sales</p>
            <p className="mt-1.5 text-xl font-bold font-mono tabular-nums text-slate-900">
              {formatCurrency(summary.totalSales, currency)}
            </p>
            <p className="mt-1 text-[11px] text-slate-500 tabular-nums">
              {summary.invoiceCount} invoices · {summary.unitsSold} units
            </p>
          </div>
          <div className="bg-white rounded-xl border border-slate-200 p-4">
            <p className="text-xs text-slate-500">Gross Profit</p>
            <p className="mt-1.5 text-xl font-bold font-mono tabular-nums text-emerald-700">
              {formatCurrency(summary.grossProfit, currency)}
            </p>
            <p className="mt-1 text-[11px] text-slate-500 tabular-nums">
              COGS: {formatCurrency(summary.totalCogs, currency)}
            </p>
          </div>
          <div className="bg-white rounded-xl border border-slate-200 p-4">
            <p className="text-xs text-slate-500">Operating Expenses</p>
            <p className="mt-1.5 text-xl font-bold font-mono tabular-nums text-amber-800">
              {formatCurrency(summary.totalExpenses, currency)}
            </p>
            <p className="mt-1 text-[11px] text-slate-500 tabular-nums">
              Purchases: {formatCurrency(summary.totalPurchases, currency)}
            </p>
          </div>
          <div className="bg-white rounded-xl border border-slate-200 p-4">
            <p className="text-xs text-slate-500">Net Profit</p>
            <p
              className={`mt-1.5 text-xl font-bold font-mono tabular-nums ${
                summary.netProfit >= 0 ? 'text-[#0F5257]' : 'text-red-700'
              }`}
            >
              {formatCurrency(summary.netProfit, currency)}
            </p>
            <p className="mt-1 text-[11px] text-slate-500 tabular-nums">
              Net margin: {summary.profitMargin.toFixed(1)}%
            </p>
          </div>
        </div>

        {/* Active Tab Details */}
        {tab === 'pnl' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-100">
                <h2 className="text-base font-semibold text-slate-900">
                  Profit & Loss Statement · {rangeLabel}
                </h2>
              </div>
              <div className="divide-y divide-slate-100 text-sm tabular-nums">
                <div className="px-6 py-3 flex justify-between">
                  <span className="text-slate-700">Gross Sales (before discounts)</span>
                  <span className="font-mono font-medium text-slate-900">
                    {formatCurrency(grossSalesBeforeDiscounts, currency)}
                  </span>
                </div>
                <div className="px-6 py-3 flex justify-between">
                  <span className="text-slate-600">Less: Discounts Given</span>
                  <span className="font-mono text-slate-600">
                    −{formatCurrency(summary.totalDiscounts, currency)}
                  </span>
                </div>
                <div className="px-6 py-3 flex justify-between bg-slate-50/70 font-medium">
                  <span className="text-slate-900">Net Sales Revenue (excluding tax)</span>
                  <span className="font-mono text-slate-900">
                    {formatCurrency(netRevenueExTax, currency)}
                  </span>
                </div>
                <div className="px-6 py-3 flex justify-between">
                  <span className="text-slate-600">Less: Cost of Goods Sold (COGS)</span>
                  <span className="font-mono text-slate-600">
                    −{formatCurrency(summary.totalCogs, currency)}
                  </span>
                </div>
                <div className="px-6 py-3.5 flex justify-between bg-emerald-50/40 font-semibold">
                  <span className="text-emerald-900">Gross Profit</span>
                  <span className="font-mono text-emerald-800">
                    {formatCurrency(summary.grossProfit, currency)}
                  </span>
                </div>
                <div className="px-6 py-3 flex justify-between">
                  <span className="text-slate-600">Less: Operating Expenses</span>
                  <span className="font-mono text-amber-800">
                    −{formatCurrency(summary.totalExpenses, currency)}
                  </span>
                </div>
                <div className="px-6 py-4 flex justify-between bg-slate-900 text-white text-base font-bold">
                  <span>Net Profit ({summary.profitMargin.toFixed(1)}% margin)</span>
                  <span className="font-mono">{formatCurrency(summary.netProfit, currency)}</span>
                </div>
              </div>
              <div className="px-6 py-3.5 bg-slate-50 border-t border-slate-100 text-xs text-slate-600 flex flex-wrap justify-between gap-2 tabular-nums">
                <span>
                  Sales Tax Collected (separate from revenue):{' '}
                  <strong className="font-mono text-slate-900">
                    {formatCurrency(summary.totalTaxCollected, currency)}
                  </strong>
                </span>
                <span>
                  Inventory Cost Value:{' '}
                  <strong className="font-mono text-slate-900">
                    {formatCurrency(summary.inventoryCostValue, currency)}
                  </strong>
                </span>
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-6">
              <h2 className="text-base font-semibold text-slate-900 mb-4">Expenses by Category</h2>
              {expenseByCategory.length === 0 ? (
                <p className="text-sm text-slate-500 py-8 text-center">
                  No expenses logged in this period.
                </p>
              ) : (
                <ul className="space-y-3.5">
                  {expenseByCategory.map(([cat, amt]) => {
                    const pct = summary.totalExpenses > 0 ? (amt / summary.totalExpenses) * 100 : 0;
                    return (
                      <li key={cat} className="space-y-1">
                        <div className="flex justify-between text-xs tabular-nums">
                          <span className="font-medium text-slate-800">{cat}</span>
                          <span className="font-mono text-slate-600">
                            {formatCurrency(amt, currency)} ({pct.toFixed(0)}%)
                          </span>
                        </div>
                        <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-[#0F5257]"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </div>
        )}

        {tab === 'sales' && (
          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100">
              <h2 className="text-base font-semibold text-slate-900">
                Sales Report · {rangeLabel}
              </h2>
            </div>
            {filteredSales.length === 0 ? (
              <p className="text-sm text-slate-500 py-12 text-center">
                No sales recorded during this period.
              </p>
            ) : (
              <div className="overflow-x-auto thin-scroll">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-slate-100 bg-slate-50/75 text-xs font-medium text-slate-500">
                      <th className="text-left px-5 py-3">Invoice</th>
                      <th className="text-left px-4 py-3">Date</th>
                      <th className="text-left px-4 py-3">Customer</th>
                      <th className="text-right px-4 py-3">Discount</th>
                      <th className="text-right px-4 py-3">COGS</th>
                      <th className="text-right px-4 py-3">Gross Profit</th>
                      <th className="text-right px-5 py-3">Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredSales.map((s) => (
                      <tr key={s.id}>
                        <td className="px-5 py-3 font-mono text-xs font-medium text-[#0F5257]">
                          {s.invoiceNumber}
                        </td>
                        <td className="px-4 py-3 text-slate-600 tabular-nums whitespace-nowrap">
                          {formatDate(s.date)}
                        </td>
                        <td className="px-4 py-3 text-slate-900">{s.customerName}</td>
                        <td className="px-4 py-3 text-right font-mono text-xs text-slate-500 tabular-nums">
                          {formatCurrency(s.discountAmount, currency)}
                        </td>
                        <td className="px-4 py-3 text-right font-mono text-xs text-slate-600 tabular-nums">
                          {formatCurrency(s.totalCost, currency)}
                        </td>
                        <td className="px-4 py-3 text-right font-mono text-xs text-emerald-700 tabular-nums">
                          {formatCurrency(s.grossProfit, currency)}
                        </td>
                        <td className="px-5 py-3 text-right font-mono font-semibold text-slate-900 tabular-nums">
                          {formatCurrency(s.total, currency)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {tab === 'purchases' && (
          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100">
              <h2 className="text-base font-semibold text-slate-900">
                Purchases Report · {rangeLabel}
              </h2>
            </div>
            {filteredPurchases.length === 0 ? (
              <p className="text-sm text-slate-500 py-12 text-center">
                No purchases recorded during this period.
              </p>
            ) : (
              <div className="overflow-x-auto thin-scroll">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-slate-100 bg-slate-50/75 text-xs font-medium text-slate-500">
                      <th className="text-left px-5 py-3">Ref</th>
                      <th className="text-left px-4 py-3">Date</th>
                      <th className="text-left px-4 py-3">Supplier</th>
                      <th className="text-left px-4 py-3">Product</th>
                      <th className="text-right px-4 py-3">Qty</th>
                      <th className="text-left px-4 py-3">Status</th>
                      <th className="text-right px-5 py-3">Total Cost</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredPurchases.map((p) => (
                      <tr key={p.id}>
                        <td className="px-5 py-3 font-mono text-xs">{p.referenceNumber}</td>
                        <td className="px-4 py-3 text-slate-600 tabular-nums whitespace-nowrap">
                          {formatDate(p.date)}
                        </td>
                        <td className="px-4 py-3 text-slate-700">{p.supplierName}</td>
                        <td className="px-4 py-3 text-slate-900">{p.productName}</td>
                        <td className="px-4 py-3 text-right font-mono tabular-nums">{p.quantity}</td>
                        <td className="px-4 py-3 text-xs font-medium">
                          <span className={p.paymentStatus === 'Paid' ? 'text-emerald-700' : 'text-amber-700'}>
                            {p.paymentStatus}
                          </span>
                        </td>
                        <td className="px-5 py-3 text-right font-mono font-semibold text-slate-900 tabular-nums">
                          {formatCurrency(p.totalCost, currency)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {tab === 'expenses' && (
          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100">
              <h2 className="text-base font-semibold text-slate-900">
                Expenses Report · {rangeLabel}
              </h2>
            </div>
            {filteredExpenses.length === 0 ? (
              <p className="text-sm text-slate-500 py-12 text-center">
                No expenses recorded during this period.
              </p>
            ) : (
              <div className="overflow-x-auto thin-scroll">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-slate-100 bg-slate-50/75 text-xs font-medium text-slate-500">
                      <th className="text-left px-5 py-3">Date</th>
                      <th className="text-left px-4 py-3">Category</th>
                      <th className="text-left px-4 py-3">Description</th>
                      <th className="text-left px-4 py-3">Method</th>
                      <th className="text-right px-5 py-3">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredExpenses.map((e) => (
                      <tr key={e.id}>
                        <td className="px-5 py-3 text-slate-600 tabular-nums whitespace-nowrap">
                          {formatDate(e.date)}
                        </td>
                        <td className="px-4 py-3 font-medium text-slate-800">{e.category}</td>
                        <td className="px-4 py-3 text-slate-700">{e.description}</td>
                        <td className="px-4 py-3 text-slate-600">{e.paymentMethod}</td>
                        <td className="px-5 py-3 text-right font-mono font-semibold text-amber-800 tabular-nums">
                          {formatCurrency(e.amount, currency)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {tab === 'categories' && (
          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100">
              <h2 className="text-base font-semibold text-slate-900">
                Category Performance & Stock Valuation
              </h2>
            </div>
            <div className="overflow-x-auto thin-scroll">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-100 bg-slate-50/75 text-xs font-medium text-slate-500">
                    <th className="text-left px-5 py-3">Category</th>
                    <th className="text-right px-4 py-3">SKUs</th>
                    <th className="text-right px-4 py-3">In Stock</th>
                    <th className="text-right px-4 py-3">Stock Cost</th>
                    <th className="text-right px-4 py-3">Retail Value</th>
                    <th className="text-right px-4 py-3">Sold ({rangeLabel})</th>
                    <th className="text-right px-4 py-3">Revenue</th>
                    <th className="text-right px-5 py-3">Gross Profit</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 tabular-nums">
                  {categoryStats.map((c) => (
                    <tr key={c.category}>
                      <td className="px-5 py-3 font-medium text-slate-900">{c.category}</td>
                      <td className="px-4 py-3 text-right font-mono text-slate-600">
                        {c.productCount}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-slate-800">
                        {c.stockUnits}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-xs text-slate-600">
                        {formatCurrency(c.stockCostValue, currency)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-xs text-slate-900">
                        {formatCurrency(c.stockRetailValue, currency)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-slate-800">
                        {c.unitsSold}
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-medium text-slate-900">
                        {formatCurrency(c.revenue, currency)}
                      </td>
                      <td className="px-5 py-3 text-right font-mono font-semibold text-emerald-700">
                        {formatCurrency(c.grossProfit, currency)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
