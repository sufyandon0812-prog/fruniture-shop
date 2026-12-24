import { useMemo, useState } from 'react';
import { Download, Printer, Receipt, Search, Trash2 } from 'lucide-react';
import { PaymentMethod, Sale } from '../types';
import { exportToCsv, formatCurrency, formatDate } from '../utils/storage';
import { ConfirmModal } from './ConfirmModal';

interface SalesViewProps {
  sales: Sale[];
  currency: string;
  onViewInvoice: (sale: Sale) => void;
  onDeleteSale: (sale: Sale, restoreStock: boolean) => void;
  onGoToPos: () => void;
  onNotify: (type: 'success' | 'error' | 'warning' | 'info', message: string) => void;
}

export function SalesView({
  sales,
  currency,
  onViewInvoice,
  onDeleteSale,
  onGoToPos,
  onNotify,
}: SalesViewProps) {
  const [search, setSearch] = useState('');
  const [paymentFilter, setPaymentFilter] = useState<PaymentMethod | 'All'>('All');
  const [deleteTarget, setDeleteTarget] = useState<Sale | null>(null);

  const filteredSales = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...sales]
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .filter((s) => {
        if (paymentFilter !== 'All' && s.paymentMethod !== paymentFilter) return false;
        if (!q) return true;
        return (
          s.invoiceNumber.toLowerCase().includes(q) ||
          s.customerName.toLowerCase().includes(q) ||
          s.items.some((i) => i.productName.toLowerCase().includes(q))
        );
      });
  }, [sales, search, paymentFilter]);

  const totals = useMemo(() => {
    const revenue = filteredSales.reduce((s, x) => s + x.total, 0);
    const profit = filteredSales.reduce((s, x) => s + x.grossProfit, 0);
    const discounts = filteredSales.reduce((s, x) => s + x.discountAmount, 0);
    const due = filteredSales.reduce((s, x) => s + Math.max(0, x.total - x.amountPaid), 0);
    return { revenue, profit, discounts, due };
  }, [filteredSales]);

  const handleExport = () => {
    if (filteredSales.length === 0) {
      onNotify('warning', 'No invoices to export.');
      return;
    }
    exportToCsv(
      'sales-invoices.csv',
      [
        'Invoice #',
        'Date',
        'Customer',
        'Items Count',
        'Subtotal',
        'Discount',
        'Tax',
        'Total',
        'Cost',
        'Gross Profit',
        'Payment Method',
        'Amount Paid',
        'Balance Due',
      ],
      filteredSales.map((s) => [
        s.invoiceNumber,
        s.date,
        s.customerName,
        s.items.reduce((acc, i) => acc + i.quantity, 0),
        s.subtotal.toFixed(2),
        s.discountAmount.toFixed(2),
        s.taxAmount.toFixed(2),
        s.total.toFixed(2),
        s.totalCost.toFixed(2),
        s.grossProfit.toFixed(2),
        s.paymentMethod,
        s.amountPaid.toFixed(2),
        Math.max(0, s.total - s.amountPaid).toFixed(2),
      ])
    );
    onNotify('success', 'Sales CSV exported.');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            Sales Invoices
          </h1>
          <p className="mt-1 text-sm text-slate-600 tabular-nums">
            {filteredSales.length} invoices · Total {formatCurrency(totals.revenue, currency)} ·
            Gross profit {formatCurrency(totals.profit, currency)}
            {totals.due > 0 ? ` · Balance due ${formatCurrency(totals.due, currency)}` : ''}
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={handleExport}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-white border border-slate-200 text-sm font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            <Download className="h-4 w-4" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={onGoToPos}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#0F5257] text-white text-sm font-medium hover:bg-[#0B3F43] whitespace-nowrap shrink-0"
          >
            New Sale
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-col md:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search invoice #, customer name, or product..."
            className="w-full pl-10 pr-4 py-2 text-sm rounded-lg border border-slate-200 bg-slate-50/60 focus:bg-white focus:border-[#0F5257] focus:outline-none"
          />
        </div>
        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto">
          {(['All', 'Cash', 'Card', 'Bank Transfer', 'Credit'] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setPaymentFilter(m)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                paymentFilter === m ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
              }`}
            >
              {m}
            </button>
          ))}
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        {filteredSales.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <Receipt className="h-10 w-10 text-slate-300 mx-auto mb-3" />
            <h3 className="text-base font-semibold text-slate-800">
              {sales.length === 0 ? 'No sales recorded yet' : 'No matching invoices'}
            </h3>
            <p className="mt-1 text-sm text-slate-500">
              {sales.length === 0
                ? 'Process your first customer bill in the POS terminal to generate printable invoices.'
                : 'Try adjusting your search query or payment filter.'}
            </p>
            {sales.length === 0 && (
              <button
                type="button"
                onClick={onGoToPos}
                className="mt-5 px-4 py-2 rounded-lg bg-[#0F5257] text-white text-sm font-medium hover:bg-[#0B3F43]"
              >
                Open POS Billing
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto thin-scroll">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/75 text-xs font-medium text-slate-500">
                  <th className="text-left px-5 py-3">Invoice</th>
                  <th className="text-left px-4 py-3">Date</th>
                  <th className="text-left px-4 py-3">Customer</th>
                  <th className="text-left px-4 py-3">Items</th>
                  <th className="text-left px-4 py-3">Payment</th>
                  <th className="text-right px-4 py-3">Discount</th>
                  <th className="text-right px-4 py-3">Profit</th>
                  <th className="text-right px-4 py-3">Total</th>
                  <th className="text-right px-5 py-3">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredSales.map((sale) => {
                  const unitCount = sale.items.reduce((acc, i) => acc + i.quantity, 0);
                  const due = Math.max(0, sale.total - sale.amountPaid);

                  return (
                    <tr key={sale.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="px-5 py-3 font-mono text-xs font-medium text-[#0F5257] whitespace-nowrap">
                        {sale.invoiceNumber}
                      </td>
                      <td className="px-4 py-3 text-slate-600 whitespace-nowrap tabular-nums">
                        {formatDate(sale.date)}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span className="font-medium text-slate-900">{sale.customerName}</span>
                        {due > 0 && (
                          <span className="block text-[11px] font-medium text-amber-700 tabular-nums">
                            Due: {formatCurrency(due, currency)}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-slate-600 whitespace-nowrap tabular-nums">
                        {unitCount} {unitCount === 1 ? 'unit' : 'units'}
                      </td>
                      <td className="px-4 py-3 text-slate-600 whitespace-nowrap">
                        {sale.paymentMethod}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-xs text-slate-500 whitespace-nowrap tabular-nums">
                        {sale.discountAmount > 0
                          ? `−${formatCurrency(sale.discountAmount, currency)}`
                          : '—'}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-xs text-emerald-700 whitespace-nowrap tabular-nums">
                        {formatCurrency(sale.grossProfit, currency)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-semibold text-slate-900 whitespace-nowrap tabular-nums">
                        {formatCurrency(sale.total, currency)}
                      </td>
                      <td className="px-5 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => onViewInvoice(sale)}
                            className="p-2 rounded-lg text-slate-500 hover:text-[#0F5257] hover:bg-teal-50 transition-colors"
                            title="View & print invoice"
                            aria-label={`Print invoice ${sale.invoiceNumber}`}
                          >
                            <Printer className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(sale)}
                            className="p-2 rounded-lg text-slate-500 hover:text-red-700 hover:bg-red-50 transition-colors"
                            title="Delete invoice and restore stock"
                            aria-label={`Delete invoice ${sale.invoiceNumber}`}
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete invoice and restore stock?"
        message={
          deleteTarget
            ? `Delete ${deleteTarget.invoiceNumber} for ${deleteTarget.customerName} (${formatCurrency(deleteTarget.total, currency)})? Sold item quantities will be added back to inventory.`
            : ''
        }
        confirmLabel="Delete & Restore Stock"
        onConfirm={() => {
          if (deleteTarget) {
            onDeleteSale(deleteTarget, true);
            setDeleteTarget(null);
          }
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
