import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Package,
  Plus,
  Receipt,
  ShoppingBag,
  TrendingDown,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import {
  DateRangeKey,
  Expense,
  FurnitureCategory,
  NavTab,
  Product,
  Purchase,
  Sale,
} from '../types';
import {
  buildTrendSeries,
  computeCategoryStats,
  computeFinancialSummary,
  isDateInRange,
} from '../utils/calculations';
import { CATEGORY_DESCRIPTIONS, formatCurrency, formatDate, formatNumber } from '../utils/storage';
import { CategoryImage } from './CategoryImage';

interface DashboardViewProps {
  products: Product[];
  sales: Sale[];
  purchases: Purchase[];
  expenses: Expense[];
  currency: string;
  onNavigate: (tab: NavTab) => void;
  onOpenInventoryCategory: (category: FurnitureCategory) => void;
  onQuickAddProduct: () => void;
  onQuickRestock: (product: Product) => void;
  onViewInvoice: (sale: Sale) => void;
}

const RANGE_OPTIONS: { key: DateRangeKey; label: string }[] = [
  { key: 'today', label: 'Today' },
  { key: '7d', label: '7 Days' },
  { key: '30d', label: '30 Days' },
  { key: 'month', label: 'This Month' },
  { key: 'all', label: 'All Time' },
];

export function DashboardView({
  products,
  sales,
  purchases,
  expenses,
  currency,
  onNavigate,
  onOpenInventoryCategory,
  onQuickAddProduct,
  onQuickRestock,
  onViewInvoice,
}: DashboardViewProps) {
  const [range, setRange] = useState<DateRangeKey>('30d');
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const summary = useMemo(
    () => computeFinancialSummary(products, sales, purchases, expenses, range),
    [products, sales, purchases, expenses, range]
  );

  const trendDays = range === 'today' || range === '7d' ? 7 : 14;
  const trendData = useMemo(
    () => buildTrendSeries(sales, expenses, trendDays),
    [sales, expenses, trendDays]
  );

  const categoryStats = useMemo(() => computeCategoryStats(products, sales), [products, sales]);

  const lowStockProducts = useMemo(
    () =>
      products
        .filter((p) => p.stock <= p.lowStockThreshold)
        .sort((a, b) => a.stock - b.stock)
        .slice(0, 6),
    [products]
  );

  const recentSales = useMemo(
    () =>
      [...sales]
        .filter((s) => isDateInRange(s.date, range))
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
        .slice(0, 6),
    [sales, range]
  );

  const maxTrendValue = Math.max(
    1,
    ...trendData.flatMap((d) => [d.sales, d.expenses, Math.max(0, d.netProfit)])
  );

  const hasAnyTrend = trendData.some((d) => d.sales > 0 || d.expenses > 0);
  const rangeLabel = RANGE_OPTIONS.find((r) => r.key === range)?.label ?? 'All Time';

  return (
    <div className="space-y-6">
      {/* Page header + period filter */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            Showroom Overview
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Sales performance, net profit, expenses, and live furniture stock levels.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 p-1 bg-white border border-slate-200 rounded-lg overflow-x-auto max-w-full">
            {RANGE_OPTIONS.map((opt) => (
              <button
                key={opt.key}
                type="button"
                onClick={() => setRange(opt.key)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  range === opt.key
                    ? 'bg-[#0F5257] text-white'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* First-run empty workspace welcome banner (no fake data!) */}
      {products.length === 0 && sales.length === 0 && (
        <div className="grad-showroom rounded-2xl p-6 sm:p-8 text-white">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="max-w-2xl">
              <p className="text-xs font-medium text-teal-200/90 tracking-wide">
                Clean Workspace Ready
              </p>
              <h2 className="mt-2 text-2xl sm:text-3xl font-bold tracking-tight text-balance">
                Start building your real furniture catalog
              </h2>
              <p className="mt-2 text-sm sm:text-base text-slate-200/90 leading-relaxed">
                No sample or fake business figures have been added. Add your furniture products
                with purchase and selling prices, record suppliers, and begin billing from the POS
                terminal. Every record stays saved in this browser.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={onQuickAddProduct}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-white text-[#0F3D40] font-semibold text-sm hover:bg-teal-50 transition-colors whitespace-nowrap shrink-0"
              >
                <Plus className="h-4 w-4" />
                Add First Product
              </button>
              <button
                type="button"
                onClick={() => onNavigate('suppliers')}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg border border-white/25 text-white font-medium text-sm hover:bg-white/10 transition-colors whitespace-nowrap shrink-0"
              >
                Add Supplier
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 4 Signature Gradient KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {/* Total Sales */}
        <div className="grad-showroom rounded-2xl p-5 text-white flex flex-col justify-between min-h-[152px]">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-xs font-medium text-teal-100/85">Total Sales · {rangeLabel}</p>
              <p className="mt-2.5 text-2xl sm:text-[26px] font-bold tracking-tight font-mono tabular-nums leading-none">
                {formatCurrency(summary.totalSales, currency)}
              </p>
            </div>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/12 text-teal-100 shrink-0">
              <ShoppingBag className="h-5 w-5" />
            </div>
          </div>
          <div className="mt-5 pt-3 border-t border-white/12 flex items-center justify-between text-xs text-teal-100/85 tabular-nums">
            <span>{formatNumber(summary.invoiceCount)} invoices</span>
            <span>{formatNumber(summary.unitsSold)} units sold</span>
          </div>
        </div>

        {/* Net Profit */}
        <div className="grad-profit rounded-2xl p-5 text-white flex flex-col justify-between min-h-[152px]">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-xs font-medium text-sky-100/85">Net Profit · {rangeLabel}</p>
              <p className="mt-2.5 text-2xl sm:text-[26px] font-bold tracking-tight font-mono tabular-nums leading-none">
                {formatCurrency(summary.netProfit, currency)}
              </p>
            </div>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/12 text-sky-100 shrink-0">
              {summary.netProfit >= 0 ? (
                <TrendingUp className="h-5 w-5" />
              ) : (
                <TrendingDown className="h-5 w-5" />
              )}
            </div>
          </div>
          <div className="mt-5 pt-3 border-t border-white/12 flex items-center justify-between text-xs text-sky-100/85 tabular-nums">
            <span>Gross: {formatCurrency(summary.grossProfit, currency)}</span>
            <span>{summary.profitMargin.toFixed(1)}% margin</span>
          </div>
        </div>

        {/* Expenses */}
        <div className="grad-expense rounded-2xl p-5 text-white flex flex-col justify-between min-h-[152px]">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-xs font-medium text-amber-100/85">Expenses · {rangeLabel}</p>
              <p className="mt-2.5 text-2xl sm:text-[26px] font-bold tracking-tight font-mono tabular-nums leading-none">
                {formatCurrency(summary.totalExpenses, currency)}
              </p>
            </div>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/12 text-amber-100 shrink-0">
              <Wallet className="h-5 w-5" />
            </div>
          </div>
          <div className="mt-5 pt-3 border-t border-white/12 flex items-center justify-between text-xs text-amber-100/85 tabular-nums">
            <span>Purchases: {formatCurrency(summary.totalPurchases, currency)}</span>
            <button
              type="button"
              onClick={() => onNavigate('expenses')}
              className="underline decoration-amber-200/50 underline-offset-2 hover:text-white"
            >
              View
            </button>
          </div>
        </div>

        {/* Inventory Stock */}
        <div className="grad-stock rounded-2xl p-5 text-white flex flex-col justify-between min-h-[152px]">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-xs font-medium text-slate-200/85">Stock Value · At Retail</p>
              <p className="mt-2.5 text-2xl sm:text-[26px] font-bold tracking-tight font-mono tabular-nums leading-none">
                {formatCurrency(summary.inventoryRetailValue, currency)}
              </p>
            </div>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/12 text-slate-100 shrink-0">
              <Package className="h-5 w-5" />
            </div>
          </div>
          <div className="mt-5 pt-3 border-t border-white/12 flex items-center justify-between text-xs text-slate-200/85 tabular-nums">
            <span>
              {formatNumber(summary.inventoryUnits)} units · {formatNumber(products.length)} SKUs
            </span>
            <span>Cost: {formatCurrency(summary.inventoryCostValue, currency)}</span>
          </div>
        </div>
      </div>

      {/* Main Analytics Row: Chart + Low-Stock Alerts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-stretch">
        {/* Interactive Cashflow Trend Chart */}
        <section className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 flex flex-col">
          <div className="flex flex-wrap items-start justify-between gap-4 pb-5 border-b border-slate-100">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Sales, Profit & Expenses Trend
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Daily performance across the last {trendDays} days
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-[#0F5257]" />
                Sales
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-[#2563EB]" />
                Gross Profit
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-[#B45309]" />
                Expenses
              </span>
            </div>
          </div>

          <div className="flex-1 pt-6 flex flex-col justify-end min-h-[240px]">
            {!hasAnyTrend ? (
              <div className="flex-1 flex flex-col items-center justify-center text-center py-8">
                <Receipt className="h-8 w-8 text-slate-300 mb-2.5" />
                <p className="text-sm font-medium text-slate-700">
                  No sales or expenses recorded in the last {trendDays} days
                </p>
                <p className="mt-1 text-xs text-slate-500 max-w-sm">
                  Complete a sale in POS Billing or record a shop expense to see live daily trend
                  bars here.
                </p>
                <div className="mt-4 flex flex-wrap justify-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => onNavigate('pos')}
                    className="px-4 py-2 text-xs font-medium rounded-lg bg-[#0F5257] text-white hover:bg-[#0B3F43] transition-colors whitespace-nowrap shrink-0"
                  >
                    Open POS Billing
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate('expenses')}
                    className="px-4 py-2 text-xs font-medium rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
                  >
                    Log Expense
                  </button>
                </div>
              </div>
            ) : (
              <div className="relative">
                {/* Active hover tooltip readout */}
                <div className="mb-3 min-h-[22px] text-xs text-slate-600 flex flex-wrap items-center gap-x-4 gap-y-1 tabular-nums">
                  {hoveredIdx !== null && trendData[hoveredIdx] ? (
                    <>
                      <span className="font-semibold text-slate-900">
                        {trendData[hoveredIdx].label}
                      </span>
                      <span className="text-[#0F5257] font-medium">
                        Sales: {formatCurrency(trendData[hoveredIdx].sales, currency)}
                      </span>
                      <span className="text-blue-700 font-medium">
                        Gross Profit: {formatCurrency(trendData[hoveredIdx].grossProfit, currency)}
                      </span>
                      <span className="text-amber-700 font-medium">
                        Expenses: {formatCurrency(trendData[hoveredIdx].expenses, currency)}
                      </span>
                    </>
                  ) : (
                    <span className="text-slate-400">
                      Hover or tap any day column to inspect exact figures.
                    </span>
                  )}
                </div>

                {/* Responsive bar groups */}
                <div className="grid gap-1.5 sm:gap-2 items-end h-[180px] border-b border-slate-200 pb-0"
                  style={{ gridTemplateColumns: `repeat(${trendData.length}, minmax(0, 1fr))` }}
                >
                  {trendData.map((pt, idx) => {
                    const salesH = Math.max(pt.sales > 0 ? 4 : 0, (pt.sales / maxTrendValue) * 100);
                    const profitH = Math.max(
                      pt.grossProfit > 0 ? 4 : 0,
                      (Math.max(0, pt.grossProfit) / maxTrendValue) * 100
                    );
                    const expH = Math.max(
                      pt.expenses > 0 ? 4 : 0,
                      (pt.expenses / maxTrendValue) * 100
                    );
                    const isHovered = hoveredIdx === idx;

                    return (
                      <div
                        key={pt.key}
                        onMouseEnter={() => setHoveredIdx(idx)}
                        onMouseLeave={() => setHoveredIdx(null)}
                        onClick={() => setHoveredIdx(isHovered ? null : idx)}
                        className={`h-full flex items-end justify-center gap-[2px] px-0.5 rounded-t transition-colors cursor-pointer ${
                          isHovered ? 'bg-slate-100/80' : ''
                        }`}
                      >
                        <div
                          className="w-1/3 max-w-[14px] rounded-t-sm bg-[#0F5257] transition-all duration-200"
                          style={{ height: `${salesH}%` }}
                          title={`Sales: ${formatCurrency(pt.sales, currency)}`}
                        />
                        <div
                          className="w-1/3 max-w-[14px] rounded-t-sm bg-[#2563EB] transition-all duration-200"
                          style={{ height: `${profitH}%` }}
                          title={`Gross Profit: ${formatCurrency(pt.grossProfit, currency)}`}
                        />
                        <div
                          className="w-1/3 max-w-[14px] rounded-t-sm bg-[#B45309] transition-all duration-200"
                          style={{ height: `${expH}%` }}
                          title={`Expenses: ${formatCurrency(pt.expenses, currency)}`}
                        />
                      </div>
                    );
                  })}
                </div>

                {/* X-axis labels */}
                <div
                  className="grid gap-1 mt-2 text-center"
                  style={{ gridTemplateColumns: `repeat(${trendData.length}, minmax(0, 1fr))` }}
                >
                  {trendData.map((pt, idx) => (
                    <span
                      key={pt.key}
                      className={`text-[10px] sm:text-[11px] truncate tabular-nums ${
                        hoveredIdx === idx ? 'text-slate-900 font-semibold' : 'text-slate-500'
                      }`}
                    >
                      {trendDays > 7 && idx % 2 === 1 ? '' : pt.label}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        </section>

        {/* Low Stock Alerts */}
        <section className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 flex flex-col">
          <div className="flex items-start justify-between gap-3 pb-4 border-b border-slate-100">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Low-Stock Alerts</h2>
              <p className="mt-0.5 text-xs text-slate-500 tabular-nums">
                {summary.outOfStockCount} out of stock · {summary.lowStockCount} running low
              </p>
            </div>
            {lowStockProducts.length > 0 && (
              <span className="text-xs font-semibold text-amber-800 inline-flex items-center gap-1 whitespace-nowrap shrink-0">
                <AlertTriangle className="h-3.5 w-3.5" />
                Action needed
              </span>
            )}
          </div>

          <div className="flex-1 mt-3">
            {products.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center py-8">
                <Package className="h-7 w-7 text-slate-300 mb-2" />
                <p className="text-sm font-medium text-slate-700">No inventory tracked yet</p>
                <p className="mt-1 text-xs text-slate-500">
                  Stock alerts appear automatically when quantities fall to or below your threshold.
                </p>
              </div>
            ) : lowStockProducts.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center py-8">
                <div className="h-10 w-10 rounded-full bg-emerald-50 text-emerald-700 flex items-center justify-center mb-2.5">
                  <Package className="h-5 w-5" />
                </div>
                <p className="text-sm font-medium text-slate-800">All products are well stocked</p>
                <p className="mt-1 text-xs text-slate-500">
                  Every SKU is currently above its low-stock threshold.
                </p>
              </div>
            ) : (
              <ul className="divide-y divide-slate-100">
                {lowStockProducts.map((p) => {
                  const isOut = p.stock <= 0;
                  return (
                    <li key={p.id} className="py-3 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-slate-900 truncate">{p.name}</p>
                        <p className="text-xs text-slate-500 truncate mt-0.5 tabular-nums">
                          {p.category} ·{' '}
                          <span className={isOut ? 'text-red-700 font-semibold' : 'text-amber-700 font-semibold'}>
                            {isOut ? 'Out of stock' : `${p.stock} left`}
                          </span>{' '}
                          (min {p.lowStockThreshold})
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onQuickRestock(p)}
                        className="px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 hover:border-slate-300 transition-colors whitespace-nowrap shrink-0"
                      >
                        Restock
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          {products.length > 0 && (
            <button
              type="button"
              onClick={() => onNavigate('inventory')}
              className="mt-4 pt-3 border-t border-slate-100 w-full flex items-center justify-between text-xs font-medium text-[#0F5257] hover:text-[#0B3F43]"
            >
              <span>Manage full inventory</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          )}
        </section>
      </div>

      {/* Furniture Categories Showcase (6 Studio Photos) */}
      <section className="space-y-4">
        <div className="flex items-end justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">Furniture Categories</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Live product count, stock units, and retail value per showroom department.
            </p>
          </div>
          <button
            type="button"
            onClick={onQuickAddProduct}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#0F5257] hover:text-[#0B3F43] whitespace-nowrap shrink-0"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Product
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {categoryStats.map((cat) => (
            <button
              key={cat.category}
              type="button"
              onClick={() => onOpenInventoryCategory(cat.category)}
              className="group text-left bg-white rounded-2xl border border-slate-200 overflow-hidden hover:border-[#0F5257]/40 transition-colors flex flex-col"
            >
              <div className="relative aspect-[4/3] w-full overflow-hidden bg-slate-100">
                <CategoryImage
                  category={cat.category}
                  alt={`${cat.category} furniture category`}
                  className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/65 via-black/15 to-transparent" />
                <div className="absolute bottom-3 left-4 right-4 flex items-end justify-between text-white">
                  <div>
                    <h3 className="text-base font-semibold leading-tight">{cat.category}</h3>
                    <p className="text-[11px] text-white/85 mt-0.5">
                      {CATEGORY_DESCRIPTIONS[cat.category]}
                    </p>
                  </div>
                  <ArrowRight className="h-4 w-4 text-white/90 shrink-0 transition-transform group-hover:translate-x-0.5" />
                </div>
              </div>
              <div className="px-4 py-3 flex items-center justify-between text-xs text-slate-600 tabular-nums border-t border-slate-100">
                <span>
                  {cat.productCount} {cat.productCount === 1 ? 'item' : 'items'} · {cat.stockUnits}{' '}
                  units
                </span>
                <span className="font-mono font-medium text-slate-900">
                  {formatCurrency(cat.stockRetailValue, currency)}
                </span>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Recent Invoices Table */}
      <section className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        <div className="flex items-center justify-between gap-4 px-5 py-4 border-b border-slate-100">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Recent Sales · {rangeLabel}</h2>
            <p className="text-xs text-slate-500 mt-0.5">Click any invoice to view or reprint.</p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('sales')}
            className="text-xs font-medium text-[#0F5257] hover:text-[#0B3F43] inline-flex items-center gap-1 whitespace-nowrap shrink-0"
          >
            All sales
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

        {recentSales.length === 0 ? (
          <div className="px-5 py-10 text-center">
            <p className="text-sm font-medium text-slate-700">No invoices in this period</p>
            <p className="mt-1 text-xs text-slate-500">
              Completed POS checkouts will appear here automatically.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto thin-scroll">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/70 text-xs font-medium text-slate-500">
                  <th className="text-left px-5 py-3">Invoice</th>
                  <th className="text-left px-4 py-3">Date</th>
                  <th className="text-left px-4 py-3">Customer</th>
                  <th className="text-left px-4 py-3">Payment</th>
                  <th className="text-right px-4 py-3">Profit</th>
                  <th className="text-right px-5 py-3">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {recentSales.map((sale) => (
                  <tr
                    key={sale.id}
                    onClick={() => onViewInvoice(sale)}
                    className="hover:bg-slate-50 transition-colors cursor-pointer"
                  >
                    <td className="px-5 py-3 font-mono text-xs font-medium text-[#0F5257] whitespace-nowrap">
                      {sale.invoiceNumber}
                    </td>
                    <td className="px-4 py-3 text-slate-600 whitespace-nowrap tabular-nums">
                      {formatDate(sale.date)}
                    </td>
                    <td className="px-4 py-3 text-slate-900 font-medium whitespace-nowrap">
                      {sale.customerName || 'Walk-in Customer'}
                    </td>
                    <td className="px-4 py-3 text-slate-600 whitespace-nowrap">
                      {sale.paymentMethod}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-xs text-emerald-700 whitespace-nowrap tabular-nums">
                      {formatCurrency(sale.grossProfit, currency)}
                    </td>
                    <td className="px-5 py-3 text-right font-mono font-semibold text-slate-900 whitespace-nowrap tabular-nums">
                      {formatCurrency(sale.total, currency)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
