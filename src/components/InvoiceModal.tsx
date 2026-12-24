import { Printer, X } from 'lucide-react';
import { Sale, ShopSettings } from '../types';
import { formatCurrency, formatDateTime } from '../utils/storage';

interface InvoiceModalProps {
  sale: Sale | null;
  settings: ShopSettings;
  onClose: () => void;
}

export function InvoiceModal({ sale, settings, onClose }: InvoiceModalProps) {
  if (!sale) return null;

  const handlePrint = () => {
    window.print();
  };

  const balanceDue = Math.max(0, sale.total - sale.amountPaid);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-[2px] p-4 print-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={`Invoice ${sale.invoiceNumber}`}
    >
      <div className="w-full max-w-2xl max-h-[92vh] rounded-2xl bg-white border border-slate-200 shadow-2xl flex flex-col overflow-hidden print-modal-panel">
        {/* Top Action Bar (Hidden when printing) */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-slate-50 no-print">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Invoice {sale.invoiceNumber}
            </h2>
            <p className="text-xs text-slate-500">Ready to print or save as PDF</p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#0F5257] text-white text-sm font-medium hover:bg-[#0B3F43] transition-colors whitespace-nowrap shrink-0"
            >
              <Printer className="h-4 w-4" />
              Print Invoice
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-lg text-slate-500 hover:bg-slate-200/70 hover:text-slate-900"
              aria-label="Close invoice"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Printable Invoice Body */}
        <div className="overflow-y-auto thin-scroll p-6 sm:p-8 print-only-container bg-white text-slate-900">
          {/* Header */}
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-6 pb-6 border-b border-slate-200">
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-slate-900">
                {settings.shopName || 'Furniture Showroom'}
              </h1>
              {settings.tagline && (
                <p className="text-xs text-slate-500 mt-0.5">{settings.tagline}</p>
              )}
              <div className="mt-2.5 text-xs text-slate-600 space-y-0.5 leading-relaxed">
                {settings.address && <p>{settings.address}</p>}
                {(settings.phone || settings.email) && (
                  <p>{[settings.phone, settings.email].filter(Boolean).join(' · ')}</p>
                )}
                {settings.taxId && <p className="font-mono">Tax ID: {settings.taxId}</p>}
              </div>
            </div>

            <div className="sm:text-right shrink-0">
              <p className="text-xs font-medium text-slate-500 tracking-wide">Sales Invoice</p>
              <p className="mt-1 text-xl font-bold font-mono text-[#0F5257]">
                {sale.invoiceNumber}
              </p>
              <p className="mt-1 text-xs text-slate-600 tabular-nums">
                {formatDateTime(sale.createdAt)}
              </p>
            </div>
          </div>

          {/* Bill To + Payment Info */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 py-5 border-b border-slate-100 text-sm">
            <div>
              <p className="text-xs font-medium text-slate-500 mb-1">Bill To</p>
              <p className="font-semibold text-slate-900">
                {sale.customerName || 'Walk-in Customer'}
              </p>
              {sale.customerPhone && (
                <p className="text-xs text-slate-600 mt-0.5">{sale.customerPhone}</p>
              )}
              {sale.customerAddress && (
                <p className="text-xs text-slate-600 mt-0.5">{sale.customerAddress}</p>
              )}
            </div>
            <div className="sm:text-right">
              <p className="text-xs font-medium text-slate-500 mb-1">Payment Details</p>
              <p className="font-medium text-slate-900">{sale.paymentMethod}</p>
              <p className="text-xs text-slate-600 mt-0.5 tabular-nums">
                Status:{' '}
                <span className={balanceDue > 0 ? 'text-amber-700 font-semibold' : 'text-emerald-700 font-semibold'}>
                  {balanceDue > 0 ? `Balance Due (${formatCurrency(balanceDue, settings.currency)})` : 'Paid in Full'}
                </span>
              </p>
            </div>
          </div>

          {/* Line Items */}
          <div className="py-5">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-medium text-slate-500">
                  <th className="text-left py-2.5 pr-3">Item Description</th>
                  <th className="text-right py-2.5 px-2">Qty</th>
                  <th className="text-right py-2.5 px-2">Unit Price</th>
                  <th className="text-right py-2.5 pl-2">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {sale.items.map((item, idx) => (
                  <tr key={`${item.productId}_${idx}`}>
                    <td className="py-3 pr-3">
                      <p className="font-medium text-slate-900">{item.productName}</p>
                      <p className="text-[11px] text-slate-500 font-mono">
                        {item.sku} · {item.category}
                      </p>
                    </td>
                    <td className="py-3 px-2 text-right font-mono tabular-nums text-slate-700">
                      {item.quantity}
                    </td>
                    <td className="py-3 px-2 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                      {formatCurrency(item.unitPrice, settings.currency)}
                    </td>
                    <td className="py-3 pl-2 text-right font-mono tabular-nums font-medium text-slate-900 whitespace-nowrap">
                      {formatCurrency(item.lineTotal, settings.currency)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Totals */}
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-6 pt-4 border-t border-slate-200">
            <div className="text-xs text-slate-500 max-w-xs space-y-1.5">
              {sale.notes && (
                <div>
                  <p className="font-medium text-slate-700">Notes</p>
                  <p className="mt-0.5 text-slate-600">{sale.notes}</p>
                </div>
              )}
            </div>

            <div className="w-full sm:w-64 space-y-2 text-sm tabular-nums">
              <div className="flex justify-between text-slate-600">
                <span>Subtotal</span>
                <span className="font-mono">{formatCurrency(sale.subtotal, settings.currency)}</span>
              </div>
              {sale.discountAmount > 0 && (
                <div className="flex justify-between text-emerald-700">
                  <span>
                    Discount
                    {sale.discountType === 'percent' ? ` (${sale.discountValue}%)` : ''}
                  </span>
                  <span className="font-mono">
                    −{formatCurrency(sale.discountAmount, settings.currency)}
                  </span>
                </div>
              )}
              {sale.taxAmount > 0 && (
                <div className="flex justify-between text-slate-600">
                  <span>Tax ({sale.taxRate}%)</span>
                  <span className="font-mono">
                    {formatCurrency(sale.taxAmount, settings.currency)}
                  </span>
                </div>
              )}
              <div className="flex justify-between pt-2.5 border-t border-slate-900 text-base font-bold text-slate-900">
                <span>Total</span>
                <span className="font-mono">{formatCurrency(sale.total, settings.currency)}</span>
              </div>
              <div className="flex justify-between text-xs text-slate-600 pt-1">
                <span>Amount Paid</span>
                <span className="font-mono">
                  {formatCurrency(sale.amountPaid, settings.currency)}
                </span>
              </div>
              {sale.changeDue > 0 && (
                <div className="flex justify-between text-xs text-slate-600">
                  <span>Change Returned</span>
                  <span className="font-mono">
                    {formatCurrency(sale.changeDue, settings.currency)}
                  </span>
                </div>
              )}
              {balanceDue > 0 && (
                <div className="flex justify-between text-xs font-semibold text-amber-700">
                  <span>Balance Due</span>
                  <span className="font-mono">{formatCurrency(balanceDue, settings.currency)}</span>
                </div>
              )}
            </div>
          </div>

          {/* Footer */}
          <div className="mt-8 pt-4 border-t border-slate-100 text-center text-xs text-slate-500">
            <p>{settings.invoiceFooter || 'Thank you for your business.'}</p>
          </div>
        </div>
      </div>
    </div>
  );
}
