import { FormEvent, useEffect, useMemo, useState } from 'react';
import { Download, Plus, Search, Trash2, Truck, X } from 'lucide-react';
import { Product, Purchase, Supplier } from '../types';
import { exportToCsv, formatCurrency, formatDate, generateId, todayInputDate } from '../utils/storage';
import { ConfirmModal } from './ConfirmModal';

interface PurchasesViewProps {
  purchases: Purchase[];
  products: Product[];
  suppliers: Supplier[];
  currency: string;
  prefillProductId: string | null;
  onClearPrefill: () => void;
  onAddPurchase: (purchase: Purchase, updateProductCost: boolean) => void;
  onTogglePurchaseStatus: (purchaseId: string) => void;
  onDeletePurchase: (purchase: Purchase) => void;
  onNotify: (type: 'success' | 'error' | 'warning' | 'info', message: string) => void;
}

export function PurchasesView({
  purchases,
  products,
  suppliers,
  currency,
  prefillProductId,
  onClearPrefill,
  onAddPurchase,
  onTogglePurchaseStatus,
  onDeletePurchase,
  onNotify,
}: PurchasesViewProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | 'Paid' | 'Pending'>('All');
  const [modalOpen, setModalOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Purchase | null>(null);

  const [productId, setProductId] = useState('');
  const [supplierId, setSupplierId] = useState('');
  const [date, setDate] = useState(todayInputDate());
  const [referenceNumber, setReferenceNumber] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [unitCost, setUnitCost] = useState('');
  const [paymentStatus, setPaymentStatus] = useState<'Paid' | 'Pending'>('Paid');
  const [updateCost, setUpdateCost] = useState(true);
  const [notes, setNotes] = useState('');

  useEffect(() => {
    if (prefillProductId) {
      const target = products.find((p) => p.id === prefillProductId);
      if (target) {
        setProductId(target.id);
        setSupplierId(target.supplierId || '');
        setUnitCost(String(target.purchasePrice));
        setQuantity('5');
        setDate(todayInputDate());
        setReferenceNumber(`PO-${purchases.length + 101}`);
        setPaymentStatus('Paid');
        setNotes('');
        setModalOpen(true);
      }
      onClearPrefill();
    }
  }, [prefillProductId, products, purchases.length, onClearPrefill]);

  const openNewModal = () => {
    if (products.length === 0) {
      onNotify('warning', 'Add at least one furniture product in Inventory before recording a purchase.');
      return;
    }
    const first = products[0];
    setProductId(first.id);
    setSupplierId(first.supplierId || '');
    setUnitCost(String(first.purchasePrice));
    setQuantity('1');
    setDate(todayInputDate());
    setReferenceNumber(`PO-${purchases.length + 101}`);
    setPaymentStatus('Paid');
    setUpdateCost(true);
    setNotes('');
    setModalOpen(true);
  };

  const handleProductChange = (newId: string) => {
    setProductId(newId);
    const p = products.find((item) => item.id === newId);
    if (p) {
      setUnitCost(String(p.purchasePrice));
      if (p.supplierId) setSupplierId(p.supplierId);
    }
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...purchases]
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .filter((p) => {
        if (statusFilter !== 'All' && p.paymentStatus !== statusFilter) return false;
        if (!q) return true;
        return (
          p.referenceNumber.toLowerCase().includes(q) ||
          p.productName.toLowerCase().includes(q) ||
          p.supplierName.toLowerCase().includes(q) ||
          p.sku.toLowerCase().includes(q)
        );
      });
  }, [purchases, search, statusFilter]);

  const totals = useMemo(() => {
    const totalSpent = filtered.reduce((s, p) => s + p.totalCost, 0);
    const pending = filtered
      .filter((p) => p.paymentStatus === 'Pending')
      .reduce((s, p) => s + p.totalCost, 0);
    const units = filtered.reduce((s, p) => s + p.quantity, 0);
    return { totalSpent, pending, units };
  }, [filtered]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const product = products.find((p) => p.id === productId);
    if (!product) return onNotify('error', 'Select a valid product.');
    const qty = Number(quantity);
    const cost = Number(unitCost);
    if (!Number.isInteger(qty) || qty <= 0)
      return onNotify('error', 'Quantity must be a positive whole number.');
    if (Number.isNaN(cost) || cost < 0)
      return onNotify('error', 'Unit purchase cost must be 0 or greater.');

    const supplier = suppliers.find((s) => s.id === supplierId);
    const purchase: Purchase = {
      id: generateId('pur'),
      referenceNumber: referenceNumber.trim() || `PO-${purchases.length + 101}`,
      date: date || todayInputDate(),
      supplierId: supplier?.id ?? '',
      supplierName: supplier?.name ?? 'Direct Purchase',
      productId: product.id,
      productName: product.name,
      sku: product.sku,
      quantity: qty,
      unitCost: Number(cost.toFixed(2)),
      totalCost: Number((qty * cost).toFixed(2)),
      paymentStatus,
      notes: notes.trim(),
      createdAt: new Date().toISOString(),
    };

    onAddPurchase(purchase, updateCost);
    setModalOpen(false);
  };

  const handleExport = () => {
    if (filtered.length === 0) {
      onNotify('warning', 'No purchases to export.');
      return;
    }
    exportToCsv(
      'stock-purchases.csv',
      ['Reference', 'Date', 'Supplier', 'SKU', 'Product', 'Qty', 'Unit Cost', 'Total Cost', 'Status'],
      filtered.map((p) => [
        p.referenceNumber,
        p.date,
        p.supplierName,
        p.sku,
        p.productName,
        p.quantity,
        p.unitCost.toFixed(2),
        p.totalCost.toFixed(2),
        p.paymentStatus,
      ])
    );
    onNotify('success', 'Purchases CSV exported.');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            Stock Purchases
          </h1>
          <p className="mt-1 text-sm text-slate-600 tabular-nums">
            {filtered.length} orders · {totals.units} units received · Total{' '}
            {formatCurrency(totals.totalSpent, currency)}
            {totals.pending > 0 ? ` · Pending ${formatCurrency(totals.pending, currency)}` : ''}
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
            onClick={openNewModal}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#0F5257] text-white text-sm font-medium hover:bg-[#0B3F43] whitespace-nowrap shrink-0"
          >
            <Plus className="h-4 w-4" />
            Record Purchase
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
            placeholder="Search reference #, product, SKU, or supplier..."
            className="w-full pl-10 pr-4 py-2 text-sm rounded-lg border border-slate-200 bg-slate-50/60 focus:bg-white focus:border-[#0F5257] focus:outline-none"
          />
        </div>
        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
          {(['All', 'Paid', 'Pending'] as const).map((status) => (
            <button
              key={status}
              type="button"
              onClick={() => setStatusFilter(status)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                statusFilter === status ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
              }`}
            >
              {status}
            </button>
          ))}
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        {filtered.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <Truck className="h-10 w-10 text-slate-300 mx-auto mb-3" />
            <h3 className="text-base font-semibold text-slate-800">
              {purchases.length === 0 ? 'No purchase orders recorded' : 'No matching purchases'}
            </h3>
            <p className="mt-1 text-sm text-slate-500 max-w-md mx-auto">
              Recording a supplier purchase automatically adds the received quantity into your
              product inventory.
            </p>
            {purchases.length === 0 && (
              <button
                type="button"
                onClick={openNewModal}
                className="mt-5 inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#0F5257] text-white text-sm font-medium hover:bg-[#0B3F43]"
              >
                <Plus className="h-4 w-4" />
                Record First Purchase
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto thin-scroll">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/75 text-xs font-medium text-slate-500">
                  <th className="text-left px-5 py-3">Reference</th>
                  <th className="text-left px-4 py-3">Date</th>
                  <th className="text-left px-4 py-3">Product</th>
                  <th className="text-left px-4 py-3">Supplier</th>
                  <th className="text-right px-4 py-3">Qty</th>
                  <th className="text-right px-4 py-3">Unit Cost</th>
                  <th className="text-right px-4 py-3">Total</th>
                  <th className="text-left px-4 py-3">Payment</th>
                  <th className="text-right px-5 py-3">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="px-5 py-3 font-mono text-xs font-medium text-slate-700 whitespace-nowrap">
                      {p.referenceNumber}
                    </td>
                    <td className="px-4 py-3 text-slate-600 whitespace-nowrap tabular-nums">
                      {formatDate(p.date)}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <span className="font-medium text-slate-900">{p.productName}</span>
                      <span className="block text-[11px] font-mono text-slate-500">{p.sku}</span>
                    </td>
                    <td className="px-4 py-3 text-slate-600 whitespace-nowrap">{p.supplierName}</td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-800">
                      +{p.quantity}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-xs tabular-nums text-slate-600 whitespace-nowrap">
                      {formatCurrency(p.unitCost, currency)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums text-slate-900 whitespace-nowrap">
                      {formatCurrency(p.totalCost, currency)}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => onTogglePurchaseStatus(p.id)}
                        className={`text-xs font-medium underline decoration-dotted underline-offset-2 ${
                          p.paymentStatus === 'Paid' ? 'text-emerald-700' : 'text-amber-700'
                        }`}
                        title="Click to toggle Paid / Pending"
                      >
                        {p.paymentStatus}
                      </button>
                    </td>
                    <td className="px-5 py-3 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(p)}
                        className="p-2 rounded-lg text-slate-500 hover:text-red-700 hover:bg-red-50 transition-colors"
                        title="Delete purchase and revert stock"
                        aria-label={`Delete purchase ${p.referenceNumber}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add Purchase Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-[2px] p-4 no-print"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-lg rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
              <div>
                <h2 className="text-lg font-semibold text-slate-900">Record Stock Purchase</h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Automatically increases product inventory quantity.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-2 rounded-lg text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Furniture Product *
                  </label>
                  <select
                    required
                    value={productId}
                    onChange={(e) => handleProductChange(e.target.value)}
                    className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-200 bg-white focus:border-[#0F5257] focus:outline-none"
                  >
                    {products.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} ({p.sku}) — {p.stock} in stock
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Supplier</label>
                  <select
                    value={supplierId}
                    onChange={(e) => setSupplierId(e.target.value)}
                    className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-200 bg-white focus:border-[#0F5257] focus:outline-none"
                  >
                    <option value="">Direct Purchase</option>
                    {suppliers.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Reference #
                  </label>
                  <input
                    type="text"
                    value={referenceNumber}
                    onChange={(e) => setReferenceNumber(e.target.value)}
                    className="w-full px-3.5 py-2 text-sm font-mono rounded-lg border border-slate-200 focus:border-[#0F5257] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Quantity Received *
                  </label>
                  <input
                    type="number"
                    min="1"
                    step="1"
                    required
                    value={quantity}
                    onChange={(e) => setQuantity(e.target.value)}
                    className="w-full px-3.5 py-2 text-sm font-mono tabular-nums rounded-lg border border-slate-200 focus:border-[#0F5257] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Unit Cost ({currency.trim()}) *
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    required
                    value={unitCost}
                    onChange={(e) => setUnitCost(e.target.value)}
                    className="w-full px-3.5 py-2 text-sm font-mono tabular-nums rounded-lg border border-slate-200 focus:border-[#0F5257] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Date *</label>
                  <input
                    type="date"
                    required
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-200 focus:border-[#0F5257] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Payment Status
                  </label>
                  <select
                    value={paymentStatus}
                    onChange={(e) => setPaymentStatus(e.target.value as 'Paid' | 'Pending')}
                    className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-200 bg-white focus:border-[#0F5257] focus:outline-none"
                  >
                    <option value="Paid">Paid</option>
                    <option value="Pending">Pending</option>
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={updateCost}
                      onChange={(e) => setUpdateCost(e.target.checked)}
                      className="rounded border-slate-300 accent-[#0F5257]"
                    />
                    Update product’s default purchase price to this unit cost
                  </label>
                </div>

                <div className="sm:col-span-2 rounded-lg bg-slate-50 border border-slate-200 px-4 py-2.5 flex justify-between items-center text-sm tabular-nums">
                  <span className="text-slate-600">Total Purchase Value</span>
                  <span className="font-mono font-bold text-slate-900">
                    {formatCurrency((Number(quantity) || 0) * (Number(unitCost) || 0), currency)}
                  </span>
                </div>
              </div>

              <div className="flex justify-end gap-2.5 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 text-sm font-medium border border-slate-200 rounded-lg text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 text-sm font-medium rounded-lg bg-[#0F5257] text-white hover:bg-[#0B3F43]"
                >
                  Save & Add Stock
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete purchase record?"
        message={
          deleteTarget
            ? `Delete ${deleteTarget.referenceNumber} (${deleteTarget.quantity} × ${deleteTarget.productName})? This will subtract ${deleteTarget.quantity} unit(s) back from current stock.`
            : ''
        }
        confirmLabel="Delete & Adjust Stock"
        onConfirm={() => {
          if (deleteTarget) {
            onDeletePurchase(deleteTarget);
            setDeleteTarget(null);
          }
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
