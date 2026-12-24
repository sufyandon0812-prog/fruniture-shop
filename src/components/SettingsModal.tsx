import { ChangeEvent, FormEvent, useEffect, useRef, useState } from 'react';
import { Download, Trash2, Upload, X } from 'lucide-react';
import { ShopSettings, StoreState } from '../types';
import {
  CURRENCY_OPTIONS,
  downloadJson,
  validateImportedStore,
} from '../utils/storage';
import { ConfirmModal } from './ConfirmModal';

interface SettingsModalProps {
  open: boolean;
  store: StoreState;
  onClose: () => void;
  onSaveSettings: (settings: ShopSettings) => void;
  onImportStore: (nextStore: StoreState) => void;
  onResetAllData: () => void;
  onNotify: (type: 'success' | 'error' | 'warning' | 'info', message: string) => void;
}

export function SettingsModal({
  open,
  store,
  onClose,
  onSaveSettings,
  onImportStore,
  onResetAllData,
  onNotify,
}: SettingsModalProps) {
  const [form, setForm] = useState<ShopSettings>(store.settings);
  const [confirmReset, setConfirmReset] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setForm(store.settings);
    }
  }, [open, store.settings]);

  if (!open) return null;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!form.shopName.trim()) {
      onNotify('error', 'Shop name cannot be empty.');
      return;
    }
    onSaveSettings({
      ...form,
      shopName: form.shopName.trim(),
      defaultTaxRate: Math.max(0, Math.min(100, Number(form.defaultTaxRate) || 0)),
      defaultLowStockThreshold: Math.max(0, Math.floor(Number(form.defaultLowStockThreshold) || 0)),
      nextInvoiceSequence: Math.max(1, Math.floor(Number(form.nextInvoiceSequence) || 1001)),
    });
    onClose();
  };

  const handleBackupExport = () => {
    const dateStamp = new Date().toISOString().slice(0, 10);
    downloadJson(`timberline-backup-${dateStamp}.json`, store);
    onNotify('success', 'Full JSON database backup downloaded.');
  };

  const handleImportFile = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        const validated = validateImportedStore(parsed);
        if (!validated) {
          onNotify('error', 'Invalid backup file format.');
          return;
        }
        onImportStore(validated);
        setForm(validated.settings);
        onClose();
      } catch {
        onNotify('error', 'Could not read the selected JSON backup file.');
      } finally {
        if (fileInputRef.current) fileInputRef.current.value = '';
      }
    };
    reader.readAsText(file);
  };

  return (
    <>
      <div
        className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-[2px] p-4 no-print"
        role="dialog"
        aria-modal="true"
      >
        <div className="w-full max-w-2xl max-h-[92vh] rounded-2xl bg-white border border-slate-200 shadow-2xl flex flex-col overflow-hidden">
          <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
            <div>
              <h2 className="text-lg font-semibold text-slate-900">Shop Settings & Backup</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Customize printable invoices, currency, and local database backups.
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              aria-label="Close settings"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <form onSubmit={handleSubmit} className="overflow-y-auto thin-scroll p-6 space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Shop Name *</label>
                <input
                  type="text"
                  required
                  value={form.shopName}
                  onChange={(e) => setForm({ ...form, shopName: e.target.value })}
                  className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-200 focus:border-[#0F5257] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Tagline</label>
                <input
                  type="text"
                  value={form.tagline}
                  onChange={(e) => setForm({ ...form, tagline: e.target.value })}
                  className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-200 focus:border-[#0F5257] focus:outline-none"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Showroom Address
                </label>
                <input
                  type="text"
                  value={form.address}
                  onChange={(e) => setForm({ ...form, address: e.target.value })}
                  placeholder="Street, City, Postal Code"
                  className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-200 focus:border-[#0F5257] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Phone</label>
                <input
                  type="text"
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-200 focus:border-[#0F5257] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Email</label>
                <input
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-200 focus:border-[#0F5257] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Currency</label>
                <select
                  value={form.currency}
                  onChange={(e) => setForm({ ...form, currency: e.target.value })}
                  className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-200 bg-white focus:border-[#0F5257] focus:outline-none"
                >
                  {CURRENCY_OPTIONS.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Tax ID / NTN (Optional)
                </label>
                <input
                  type="text"
                  value={form.taxId}
                  onChange={(e) => setForm({ ...form, taxId: e.target.value })}
                  className="w-full px-3.5 py-2 text-sm font-mono rounded-lg border border-slate-200 focus:border-[#0F5257] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Default Tax Rate (%)
                </label>
                <input
                  type="number"
                  min="0"
                  max="100"
                  step="0.1"
                  value={form.defaultTaxRate}
                  onChange={(e) => setForm({ ...form, defaultTaxRate: Number(e.target.value) })}
                  className="w-full px-3.5 py-2 text-sm font-mono tabular-nums rounded-lg border border-slate-200 focus:border-[#0F5257] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Default Low-Stock Alert
                </label>
                <input
                  type="number"
                  min="0"
                  step="1"
                  value={form.defaultLowStockThreshold}
                  onChange={(e) =>
                    setForm({ ...form, defaultLowStockThreshold: Number(e.target.value) })
                  }
                  className="w-full px-3.5 py-2 text-sm font-mono tabular-nums rounded-lg border border-slate-200 focus:border-[#0F5257] focus:outline-none"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Invoice Footer Note
                </label>
                <textarea
                  rows={2}
                  value={form.invoiceFooter}
                  onChange={(e) => setForm({ ...form, invoiceFooter: e.target.value })}
                  className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-200 focus:border-[#0F5257] focus:outline-none resize-none"
                />
              </div>
            </div>

            {/* Backup & Restore Section */}
            <div className="pt-5 border-t border-slate-200 space-y-3">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  Local Data Backup & Restore
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  All records are stored in this browser. Download regular JSON backups so your
                  data is safe across devices or cleared browser history.
                </p>
              </div>
              <div className="flex flex-wrap gap-2.5">
                <button
                  type="button"
                  onClick={handleBackupExport}
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                >
                  <Download className="h-3.5 w-3.5" />
                  Download Backup (.json)
                </button>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                >
                  <Upload className="h-3.5 w-3.5" />
                  Restore Backup
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="application/json"
                  onChange={handleImportFile}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => setConfirmReset(true)}
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-lg border border-red-200 bg-red-50 text-red-700 hover:bg-red-100"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Clear All Data
                </button>
              </div>
            </div>

            <div className="flex justify-end gap-2.5 pt-4 border-t border-slate-100">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-sm font-medium border border-slate-200 rounded-lg text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2 text-sm font-medium rounded-lg bg-[#0F5257] text-white hover:bg-[#0B3F43]"
              >
                Save Settings
              </button>
            </div>
          </form>
        </div>
      </div>

      <ConfirmModal
        open={confirmReset}
        title="Erase all saved shop records?"
        message="This permanently removes all products, sales invoices, customers, suppliers, purchases, and expenses saved in this browser. Download a JSON backup first if you need them."
        confirmLabel="Erase Everything"
        onConfirm={() => {
          onResetAllData();
          setConfirmReset(false);
          onClose();
        }}
        onCancel={() => setConfirmReset(false)}
      />
    </>
  );
}
