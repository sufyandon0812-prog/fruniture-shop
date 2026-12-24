import { FormEvent, useMemo, useState } from 'react';
import { Building2, Download, Pencil, Plus, Search, Trash2, Users, X } from 'lucide-react';
import { Customer, Purchase, Sale, Supplier } from '../types';
import { exportToCsv, formatCurrency, generateId } from '../utils/storage';
import { ConfirmModal } from './ConfirmModal';

interface CustomersViewProps {
  customers: Customer[];
  sales: Sale[];
  currency: string;
  onSaveCustomer: (customer: Customer, isNew: boolean) => void;
  onDeleteCustomer: (id: string) => void;
  onNotify: (type: 'success' | 'error' | 'warning' | 'info', message: string) => void;
}

export function CustomersView({
  customers,
  sales,
  currency,
  onSaveCustomer,
  onDeleteCustomer,
  onNotify,
}: CustomersViewProps) {
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Customer | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Customer | null>(null);

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [address, setAddress] = useState('');
  const [notes, setNotes] = useState('');

  const metrics = useMemo(() => {
    const map = new Map<string, { orders: number; spent: number; due: number }>();
    for (const s of sales) {
      if (!s.customerId) continue;
      const cur = map.get(s.customerId) ?? { orders: 0, spent: 0, due: 0 };
      cur.orders += 1;
      cur.spent += s.total;
      cur.due += Math.max(0, s.total - s.amountPaid);
      map.set(s.customerId, cur);
    }
    return map;
  }, [sales]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return customers
      .filter((c) => {
        if (!q) return true;
        return (
          c.name.toLowerCase().includes(q) ||
          c.phone.toLowerCase().includes(q) ||
          c.email.toLowerCase().includes(q) ||
          c.address.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [customers, search]);

  const openCreate = () => {
    setEditing(null);
    setName('');
    setPhone('');
    setEmail('');
    setAddress('');
    setNotes('');
    setModalOpen(true);
  };

  const openEdit = (c: Customer) => {
    setEditing(c);
    setName(c.name);
    setPhone(c.phone);
    setEmail(c.email);
    setAddress(c.address);
    setNotes(c.notes);
    setModalOpen(true);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return onNotify('error', 'Customer name is required.');
    const customer: Customer = {
      id: editing ? editing.id : generateId('cus'),
      name: name.trim(),
      phone: phone.trim(),
      email: email.trim(),
      address: address.trim(),
      notes: notes.trim(),
      createdAt: editing ? editing.createdAt : new Date().toISOString(),
    };
    onSaveCustomer(customer, !editing);
    setModalOpen(false);
  };

  const handleExport = () => {
    if (filtered.length === 0) return onNotify('warning', 'No customers to export.');
    exportToCsv(
      'customers.csv',
      ['Name', 'Phone', 'Email', 'Address', 'Orders', 'Total Spent', 'Balance Due'],
      filtered.map((c) => {
        const m = metrics.get(c.id) ?? { orders: 0, spent: 0, due: 0 };
        return [c.name, c.phone, c.email, c.address, m.orders, m.spent.toFixed(2), m.due.toFixed(2)];
      })
    );
    onNotify('success', 'Customers CSV exported.');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">Customers</h1>
          <p className="mt-1 text-sm text-slate-600 tabular-nums">
            {customers.length} saved customer profiles with linked purchase history.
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
            Add Customer
          </button>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 p-4">
        <div className="relative">
          <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search customers by name, phone, email, or address..."
            className="w-full pl-10 pr-4 py-2 text-sm rounded-lg border border-slate-200 bg-slate-50/60 focus:bg-white focus:border-[#0F5257] focus:outline-none"
          />
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        {filtered.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <Users className="h-10 w-10 text-slate-300 mx-auto mb-3" />
            <h3 className="text-base font-semibold text-slate-800">
              {customers.length === 0 ? 'No customers added yet' : 'No matching customers'}
            </h3>
            <p className="mt-1 text-sm text-slate-500">
              Save repeat buyers for fast POS checkout, delivery addresses, and credit tracking.
            </p>
            {customers.length === 0 && (
              <button
                type="button"
                onClick={openCreate}
                className="mt-5 inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#0F5257] text-white text-sm font-medium hover:bg-[#0B3F43]"
              >
                <Plus className="h-4 w-4" />
                Add First Customer
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto thin-scroll">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/75 text-xs font-medium text-slate-500">
                  <th className="text-left px-5 py-3">Customer</th>
                  <th className="text-left px-4 py-3">Contact</th>
                  <th className="text-left px-4 py-3">Address</th>
                  <th className="text-right px-4 py-3">Orders</th>
                  <th className="text-right px-4 py-3">Total Spent</th>
                  <th className="text-right px-4 py-3">Balance Due</th>
                  <th className="text-right px-5 py-3">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((c) => {
                  const m = metrics.get(c.id) ?? { orders: 0, spent: 0, due: 0 };
                  return (
                    <tr key={c.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="px-5 py-3 whitespace-nowrap">
                        <p className="font-medium text-slate-900">{c.name}</p>
                        {c.notes && (
                          <p className="text-[11px] text-slate-500 truncate max-w-[200px]">
                            {c.notes}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-xs text-slate-600">
                        {c.phone && <p className="font-mono text-slate-800">{c.phone}</p>}
                        {c.email && <p>{c.email}</p>}
                        {!c.phone && !c.email && <span>—</span>}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600 max-w-[240px] truncate">
                        {c.address || '—'}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-700">
                        {m.orders}
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-medium tabular-nums text-slate-900 whitespace-nowrap">
                        {formatCurrency(m.spent, currency)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-xs tabular-nums whitespace-nowrap">
                        <span className={m.due > 0 ? 'text-amber-700 font-semibold' : 'text-slate-400'}>
                          {m.due > 0 ? formatCurrency(m.due, currency) : '—'}
                        </span>
                      </td>
                      <td className="px-5 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEdit(c)}
                            className="p-2 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100"
                            aria-label={`Edit ${c.name}`}
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(c)}
                            className="p-2 rounded-lg text-slate-500 hover:text-red-700 hover:bg-red-50"
                            aria-label={`Delete ${c.name}`}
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

      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-[2px] p-4 no-print"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
              <h2 className="text-lg font-semibold text-slate-900">
                {editing ? 'Edit Customer' : 'Add Customer'}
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
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Full Name *</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-200 focus:border-[#0F5257] focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Phone</label>
                  <input
                    type="text"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-200 focus:border-[#0F5257] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Email</label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-200 focus:border-[#0F5257] focus:outline-none"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Delivery Address
                </label>
                <input
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-200 focus:border-[#0F5257] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Notes</label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-200 focus:border-[#0F5257] focus:outline-none resize-none"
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
                  {editing ? 'Save Changes' : 'Save Customer'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete customer?"
        message={
          deleteTarget
            ? `Remove "${deleteTarget.name}" from your customer list? Existing invoices will keep their saved customer name.`
            : ''
        }
        confirmLabel="Delete Customer"
        onConfirm={() => {
          if (deleteTarget) {
            onDeleteCustomer(deleteTarget.id);
            setDeleteTarget(null);
          }
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}

interface SuppliersViewProps {
  suppliers: Supplier[];
  purchases: Purchase[];
  currency: string;
  onSaveSupplier: (supplier: Supplier, isNew: boolean) => void;
  onDeleteSupplier: (id: string) => void;
  onNotify: (type: 'success' | 'error' | 'warning' | 'info', message: string) => void;
}

export function SuppliersView({
  suppliers,
  purchases,
  currency,
  onSaveSupplier,
  onDeleteSupplier,
  onNotify,
}: SuppliersViewProps) {
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Supplier | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Supplier | null>(null);

  const [name, setName] = useState('');
  const [contactPerson, setContactPerson] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [address, setAddress] = useState('');
  const [paymentTerms, setPaymentTerms] = useState('');
  const [notes, setNotes] = useState('');

  const metrics = useMemo(() => {
    const map = new Map<string, { orders: number; total: number; pending: number }>();
    for (const p of purchases) {
      if (!p.supplierId) continue;
      const cur = map.get(p.supplierId) ?? { orders: 0, total: 0, pending: 0 };
      cur.orders += 1;
      cur.total += p.totalCost;
      if (p.paymentStatus === 'Pending') cur.pending += p.totalCost;
      map.set(p.supplierId, cur);
    }
    return map;
  }, [purchases]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return suppliers
      .filter((s) => {
        if (!q) return true;
        return (
          s.name.toLowerCase().includes(q) ||
          s.contactPerson.toLowerCase().includes(q) ||
          s.phone.toLowerCase().includes(q) ||
          s.email.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [suppliers, search]);

  const openCreate = () => {
    setEditing(null);
    setName('');
    setContactPerson('');
    setPhone('');
    setEmail('');
    setAddress('');
    setPaymentTerms('');
    setNotes('');
    setModalOpen(true);
  };

  const openEdit = (s: Supplier) => {
    setEditing(s);
    setName(s.name);
    setContactPerson(s.contactPerson);
    setPhone(s.phone);
    setEmail(s.email);
    setAddress(s.address);
    setPaymentTerms(s.paymentTerms);
    setNotes(s.notes);
    setModalOpen(true);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return onNotify('error', 'Supplier company name is required.');
    const supplier: Supplier = {
      id: editing ? editing.id : generateId('sup'),
      name: name.trim(),
      contactPerson: contactPerson.trim(),
      phone: phone.trim(),
      email: email.trim(),
      address: address.trim(),
      paymentTerms: paymentTerms.trim(),
      notes: notes.trim(),
      createdAt: editing ? editing.createdAt : new Date().toISOString(),
    };
    onSaveSupplier(supplier, !editing);
    setModalOpen(false);
  };

  const handleExport = () => {
    if (filtered.length === 0) return onNotify('warning', 'No suppliers to export.');
    exportToCsv(
      'suppliers.csv',
      ['Company', 'Contact Person', 'Phone', 'Email', 'Address', 'Terms', 'Orders', 'Total Purchased', 'Pending'],
      filtered.map((s) => {
        const m = metrics.get(s.id) ?? { orders: 0, total: 0, pending: 0 };
        return [
          s.name,
          s.contactPerson,
          s.phone,
          s.email,
          s.address,
          s.paymentTerms,
          m.orders,
          m.total.toFixed(2),
          m.pending.toFixed(2),
        ];
      })
    );
    onNotify('success', 'Suppliers CSV exported.');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">Suppliers</h1>
          <p className="mt-1 text-sm text-slate-600 tabular-nums">
            {suppliers.length} furniture manufacturers and wholesale vendors.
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
            Add Supplier
          </button>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 p-4">
        <div className="relative">
          <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search suppliers by company, contact person, phone, or email..."
            className="w-full pl-10 pr-4 py-2 text-sm rounded-lg border border-slate-200 bg-slate-50/60 focus:bg-white focus:border-[#0F5257] focus:outline-none"
          />
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        {filtered.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <Building2 className="h-10 w-10 text-slate-300 mx-auto mb-3" />
            <h3 className="text-base font-semibold text-slate-800">
              {suppliers.length === 0 ? 'No suppliers added yet' : 'No matching suppliers'}
            </h3>
            <p className="mt-1 text-sm text-slate-500">
              Add your timber workshops, upholstery vendors, and wholesalers to link stock orders.
            </p>
            {suppliers.length === 0 && (
              <button
                type="button"
                onClick={openCreate}
                className="mt-5 inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#0F5257] text-white text-sm font-medium hover:bg-[#0B3F43]"
              >
                <Plus className="h-4 w-4" />
                Add First Supplier
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto thin-scroll">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/75 text-xs font-medium text-slate-500">
                  <th className="text-left px-5 py-3">Supplier</th>
                  <th className="text-left px-4 py-3">Contact</th>
                  <th className="text-left px-4 py-3">Terms</th>
                  <th className="text-right px-4 py-3">Orders</th>
                  <th className="text-right px-4 py-3">Purchased</th>
                  <th className="text-right px-4 py-3">Pending</th>
                  <th className="text-right px-5 py-3">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((s) => {
                  const m = metrics.get(s.id) ?? { orders: 0, total: 0, pending: 0 };
                  return (
                    <tr key={s.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="px-5 py-3 whitespace-nowrap">
                        <p className="font-medium text-slate-900">{s.name}</p>
                        {s.contactPerson && (
                          <p className="text-xs text-slate-500">{s.contactPerson}</p>
                        )}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-xs text-slate-600">
                        {s.phone && <p className="font-mono text-slate-800">{s.phone}</p>}
                        {s.email && <p>{s.email}</p>}
                        {!s.phone && !s.email && <span>—</span>}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600 whitespace-nowrap">
                        {s.paymentTerms || '—'}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-700">
                        {m.orders}
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-medium tabular-nums text-slate-900 whitespace-nowrap">
                        {formatCurrency(m.total, currency)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-xs tabular-nums whitespace-nowrap">
                        <span className={m.pending > 0 ? 'text-amber-700 font-semibold' : 'text-slate-400'}>
                          {m.pending > 0 ? formatCurrency(m.pending, currency) : '—'}
                        </span>
                      </td>
                      <td className="px-5 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEdit(s)}
                            className="p-2 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100"
                            aria-label={`Edit ${s.name}`}
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(s)}
                            className="p-2 rounded-lg text-slate-500 hover:text-red-700 hover:bg-red-50"
                            aria-label={`Delete ${s.name}`}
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

      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-[2px] p-4 no-print"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
              <h2 className="text-lg font-semibold text-slate-900">
                {editing ? 'Edit Supplier' : 'Add Supplier'}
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
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Company Name *
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-200 focus:border-[#0F5257] focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Contact Person
                  </label>
                  <input
                    type="text"
                    value={contactPerson}
                    onChange={(e) => setContactPerson(e.target.value)}
                    className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-200 focus:border-[#0F5257] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Payment Terms
                  </label>
                  <input
                    type="text"
                    value={paymentTerms}
                    onChange={(e) => setPaymentTerms(e.target.value)}
                    placeholder="e.g. Net 30, COD"
                    className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-200 focus:border-[#0F5257] focus:outline-none"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Phone</label>
                  <input
                    type="text"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-200 focus:border-[#0F5257] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Email</label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-200 focus:border-[#0F5257] focus:outline-none"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Address</label>
                <input
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-200 focus:border-[#0F5257] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Notes</label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-200 focus:border-[#0F5257] focus:outline-none resize-none"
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
                  {editing ? 'Save Changes' : 'Save Supplier'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete supplier?"
        message={
          deleteTarget
            ? `Remove "${deleteTarget.name}" from your suppliers list? Past purchase records will retain their supplier name.`
            : ''
        }
        confirmLabel="Delete Supplier"
        onConfirm={() => {
          if (deleteTarget) {
            onDeleteSupplier(deleteTarget.id);
            setDeleteTarget(null);
          }
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
