import { FormEvent, useMemo, useState } from 'react';
import { Download, Pencil, Plus, Search, Trash2, Wallet, X } from 'lucide-react';
import { Expense, ExpenseCategory, PaymentMethod } from '../types';
import {
  EXPENSE_CATEGORIES,
  exportToCsv,
  formatCurrency,
  formatDate,
  generateId,
  todayInputDate,
} from '../utils/storage';
import { ConfirmModal } from './ConfirmModal';

interface ExpensesViewProps {
  expenses: Expense[];
  currency: string;
  onSaveExpense: (expense: Expense, isNew: boolean) => void;
  onDeleteExpense: (expenseId: string) => void;
  onNotify: (type: 'success' | 'error' | 'warning' | 'info', message: string) => void;
}

type ExpensePayment = Exclude<PaymentMethod, 'Credit'>;

export function ExpensesView({
  expenses,
  currency,
  onSaveExpense,
  onDeleteExpense,
  onNotify,
}: ExpensesViewProps) {
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<ExpenseCategory | 'All'>('All');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Expense | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Expense | null>(null);

  const [date, setDate] = useState(todayInputDate());
  const [category, setCategory] = useState<ExpenseCategory>('Rent');
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<ExpensePayment>('Cash');
  const [reference, setReference] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...expenses]
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
      .filter((e) => {
        if (categoryFilter !== 'All' && e.category !== categoryFilter) return false;
        if (!q) return true;
        return (
          e.description.toLowerCase().includes(q) ||
          e.category.toLowerCase().includes(q) ||
          e.reference.toLowerCase().includes(q)
        );
      });
  }, [expenses, search, categoryFilter]);

  const totalAmount = filtered.reduce((s, e) => s + e.amount, 0);

  const breakdown = useMemo(() => {
    const map = new Map<ExpenseCategory, number>();
    for (const c of EXPENSE_CATEGORIES) map.set(c, 0);
    for (const e of filtered) map.set(e.category, (map.get(e.category) ?? 0) + e.amount);
    return Array.from(map.entries())
      .filter(([, amt]) => amt > 0)
      .sort((a, b) => b[1] - a[1]);
  }, [filtered]);

  const openCreate = () => {
    setEditing(null);
    setDate(todayInputDate());
    setCategory('Rent');
    setDescription('');
    setAmount('');
    setPaymentMethod('Cash');
    setReference('');
    setModalOpen(true);
  };

  const openEdit = (e: Expense) => {
    setEditing(e);
    setDate(e.date);
    setCategory(e.category);
    setDescription(e.description);
    setAmount(String(e.amount));
    setPaymentMethod(e.paymentMethod);
    setReference(e.reference);
    setModalOpen(true);
  };

  const handleSubmit = (ev: FormEvent) => {
    ev.preventDefault();
    const num = Number(amount);
    if (!description.trim()) return onNotify('error', 'Enter an expense description.');
    if (Number.isNaN(num) || num <= 0)
      return onNotify('error', 'Expense amount must be greater than 0.');

    const record: Expense = {
      id: editing ? editing.id : generateId('exp'),
      date: date || todayInputDate(),
      category,
      description: description.trim(),
      amount: Number(num.toFixed(2)),
      paymentMethod,
      reference: reference.trim(),
      createdAt: editing ? editing.createdAt : new Date().toISOString(),
    };
    onSaveExpense(record, !editing);
    setModalOpen(false);
  };

  const handleExport = () => {
    if (filtered.length === 0) {
      onNotify('warning', 'No expenses to export.');
      return;
    }
    exportToCsv(
      'shop-expenses.csv',
      ['Date', 'Category', 'Description', 'Payment Method', 'Reference', 'Amount'],
      filtered.map((e) => [
        e.date,
        e.category,
        e.description,
        e.paymentMethod,
        e.reference,
        e.amount.toFixed(2),
      ])
    );
    onNotify('success', 'Expenses CSV exported.');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            Shop Expenses
          </h1>
          <p className="mt-1 text-sm text-slate-600 tabular-nums">
            {filtered.length} entries · Total {formatCurrency(totalAmount, currency)}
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
            onClick={openCreate}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#0F5257] text-white text-sm font-medium hover:bg-[#0B3F43] whitespace-nowrap shrink-0"
          >
            <Plus className="h-4 w-4" />
            Add Expense
          </button>
        </div>
      </div>

      {/* Category breakdown bar when data exists */}
      {breakdown.length > 0 && (
        <div className="bg-white rounded-2xl border border-slate-200 p-5">
          <h2 className="text-sm font-semibold text-slate-900 mb-3">Expense Distribution</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {breakdown.map(([cat, amt]) => {
              const pct = totalAmount > 0 ? (amt / totalAmount) * 100 : 0;
              return (
                <div key={cat} className="space-y-1.5">
                  <div className="flex justify-between text-xs tabular-nums">
                    <span className="font-medium text-slate-700">{cat}</span>
                    <span className="font-mono text-slate-900">
                      {formatCurrency(amt, currency)} ({pct.toFixed(0)}%)
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#523626] to-[#A16236]"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Filter toolbar */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3">
        <div className="relative">
          <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search description, category, or receipt reference..."
            className="w-full pl-10 pr-4 py-2 text-sm rounded-lg border border-slate-200 bg-slate-50/60 focus:bg-white focus:border-[#0F5257] focus:outline-none"
          />
        </div>
        <div className="flex items-center gap-1.5 overflow-x-auto thin-scroll pb-0.5">
          <button
            type="button"
            onClick={() => setCategoryFilter('All')}
            className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
              categoryFilter === 'All'
                ? 'bg-[#0F5257] text-white border-[#0F5257]'
                : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300'
            }`}
          >
            All Categories
          </button>
          {EXPENSE_CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategoryFilter(cat)}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                categoryFilter === cat
                  ? 'bg-[#0F5257] text-white border-[#0F5257]'
                  : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        {filtered.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <Wallet className="h-10 w-10 text-slate-300 mx-auto mb-3" />
            <h3 className="text-base font-semibold text-slate-800">
              {expenses.length === 0 ? 'No expenses logged yet' : 'No matching expenses'}
            </h3>
            <p className="mt-1 text-sm text-slate-500 max-w-md mx-auto">
              Track showroom rent, staff salaries, delivery fees, utilities, and repairs to keep
              net profit accurate.
            </p>
            {expenses.length === 0 && (
              <button
                type="button"
                onClick={openCreate}
                className="mt-5 inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#0F5257] text-white text-sm font-medium hover:bg-[#0B3F43]"
              >
                <Plus className="h-4 w-4" />
                Add First Expense
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto thin-scroll">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/75 text-xs font-medium text-slate-500">
                  <th className="text-left px-5 py-3">Date</th>
                  <th className="text-left px-4 py-3">Category</th>
                  <th className="text-left px-4 py-3">Description</th>
                  <th className="text-left px-4 py-3">Payment</th>
                  <th className="text-left px-4 py-3">Reference</th>
                  <th className="text-right px-4 py-3">Amount</th>
                  <th className="text-right px-5 py-3">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((e) => (
                  <tr key={e.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="px-5 py-3 text-slate-600 whitespace-nowrap tabular-nums">
                      {formatDate(e.date)}
                    </td>
                    <td className="px-4 py-3 text-slate-800 font-medium whitespace-nowrap">
                      {e.category}
                    </td>
                    <td className="px-4 py-3 text-slate-700">{e.description}</td>
                    <td className="px-4 py-3 text-slate-600 whitespace-nowrap">
                      {e.paymentMethod}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-500 whitespace-nowrap">
                      {e.reference || '—'}
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-semibold text-amber-800 whitespace-nowrap tabular-nums">
                      {formatCurrency(e.amount, currency)}
                    </td>
                    <td className="px-5 py-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openEdit(e)}
                          className="p-2 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100"
                          aria-label={`Edit expense ${e.description}`}
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(e)}
                          className="p-2 rounded-lg text-slate-500 hover:text-red-700 hover:bg-red-50"
                          aria-label={`Delete expense ${e.description}`}
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add / Edit Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-[2px] p-4 no-print"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
              <h2 className="text-lg font-semibold text-slate-900">
                {editing ? 'Edit Expense' : 'Add Expense'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-2 rounded-lg text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Date *</label>
                  <input
                    type="date"
                    required
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 focus:border-[#0F5257] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Category *
                  </label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as ExpenseCategory)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 bg-white focus:border-[#0F5257] focus:outline-none"
                  >
                    {EXPENSE_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Description *
                </label>
                <input
                  type="text"
                  required
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="e.g. Monthly showroom rent"
                  className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-200 focus:border-[#0F5257] focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Amount ({currency.trim()}) *
                  </label>
                  <input
                    type="number"
                    min="0.01"
                    step="0.01"
                    required
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    placeholder="0.00"
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums rounded-lg border border-slate-200 focus:border-[#0F5257] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Payment Method
                  </label>
                  <select
                    value={paymentMethod}
                    onChange={(e) => setPaymentMethod(e.target.value as ExpensePayment)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 bg-white focus:border-[#0F5257] focus:outline-none"
                  >
                    <option value="Cash">Cash</option>
                    <option value="Card">Card</option>
                    <option value="Bank Transfer">Bank Transfer</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Reference / Receipt # (Optional)
                </label>
                <input
                  type="text"
                  value={reference}
                  onChange={(e) => setReference(e.target.value)}
                  placeholder="e.g. RCPT-402"
                  className="w-full px-3.5 py-2 text-sm font-mono rounded-lg border border-slate-200 focus:border-[#0F5257] focus:outline-none"
                />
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
                  {editing ? 'Save Changes' : 'Save Expense'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete expense?"
        message={
          deleteTarget
            ? `Delete "${deleteTarget.description}" (${formatCurrency(deleteTarget.amount, currency)})? Profit reports will recalculate immediately.`
            : ''
        }
        confirmLabel="Delete Expense"
        onConfirm={() => {
          if (deleteTarget) {
            onDeleteExpense(deleteTarget.id);
            setDeleteTarget(null);
          }
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
