/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BarChart3,
  Building2,
  LayoutDashboard,
  Menu,
  Package,
  Plus,
  Receipt,
  Settings,
  ShoppingCart,
  Truck,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import {
  Customer,
  Expense,
  FurnitureCategory,
  NavTab,
  Product,
  Purchase,
  Sale,
  ShopSettings,
  StoreState,
  Supplier,
  ToastItem,
} from './types';
import { createEmptyStore, generateId, loadStore, saveStore } from './utils/storage';
import { DashboardView } from './components/DashboardView';
import { InventoryView } from './components/InventoryView';
import { PosView } from './components/PosView';
import { SalesView } from './components/SalesView';
import { PurchasesView } from './components/PurchasesView';
import { ExpensesView } from './components/ExpensesView';
import { CustomersView, SuppliersView } from './components/ContactsView';
import { ReportsView } from './components/ReportsView';
import { InvoiceModal } from './components/InvoiceModal';
import { SettingsModal } from './components/SettingsModal';
import { ToastStack } from './components/Toast';

const NAV_ITEMS: { key: NavTab; label: string; icon: typeof LayoutDashboard }[] = [
  { key: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { key: 'pos', label: 'POS Billing', icon: ShoppingCart },
  { key: 'inventory', label: 'Products & Stock', icon: Package },
  { key: 'sales', label: 'Sales Invoices', icon: Receipt },
  { key: 'purchases', label: 'Purchases', icon: Truck },
  { key: 'expenses', label: 'Expenses', icon: Wallet },
  { key: 'customers', label: 'Customers', icon: Users },
  { key: 'suppliers', label: 'Suppliers', icon: Building2 },
  { key: 'reports', label: 'Reports', icon: BarChart3 },
];

export default function App() {
  const initialLoad = useMemo(() => loadStore(), []);
  const [store, setStore] = useState<StoreState>(initialLoad.state);
  const [activeTab, setActiveTab] = useState<NavTab>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [inventoryCategoryJump, setInventoryCategoryJump] = useState<FurnitureCategory | 'All'>('All');
  const [addProductSignal, setAddProductSignal] = useState(0);
  const [restockProductId, setRestockProductId] = useState<string | null>(null);

  const [invoiceSale, setInvoiceSale] = useState<Sale | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const mountedRef = useRef(false);

  const notify = useCallback(
    (type: ToastItem['type'], message: string) => {
      const id = generateId('tst');
      setToasts((prev) => [...prev.slice(-3), { id, type, message }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 3600);
    },
    []
  );

  useEffect(() => {
    if (initialLoad.error) {
      notify('warning', initialLoad.error);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Persist every store mutation to localStorage
  useEffect(() => {
    if (!mountedRef.current) {
      mountedRef.current = true;
      return;
    }
    const ok = saveStore(store);
    if (!ok) {
      notify('error', 'Could not save changes to browser storage. Please download a backup.');
    }
  }, [store, notify]);

  const lowStockCount = useMemo(
    () => store.products.filter((p) => p.stock <= p.lowStockThreshold).length,
    [store.products]
  );

  const navigate = (tab: NavTab) => {
    setActiveTab(tab);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenInventoryCategory = (cat: FurnitureCategory) => {
    setInventoryCategoryJump(cat);
    navigate('inventory');
  };

  const handleQuickAddProduct = () => {
    setActiveTab('inventory');
    setMobileMenuOpen(false);
    setAddProductSignal((n) => n + 1);
  };

  const handleQuickRestock = (product: Product) => {
    setRestockProductId(product.id);
    navigate('purchases');
  };

  // --- CRUD Handlers ---
  const handleSaveProduct = (product: Product, isNew: boolean) => {
    setStore((prev) => ({
      ...prev,
      products: isNew
        ? [product, ...prev.products]
        : prev.products.map((p) => (p.id === product.id ? product : p)),
    }));
    notify('success', isNew ? `Added "${product.name}" to inventory.` : `Updated "${product.name}".`);
  };

  const handleDeleteProduct = (productId: string) => {
    const target = store.products.find((p) => p.id === productId);
    setStore((prev) => ({
      ...prev,
      products: prev.products.filter((p) => p.id !== productId),
    }));
    notify('info', target ? `Deleted "${target.name}".` : 'Product deleted.');
  };

  const handleAdjustStock = (productId: string, delta: number, reason: string) => {
    setStore((prev) => ({
      ...prev,
      products: prev.products.map((p) =>
        p.id === productId
          ? { ...p, stock: Math.max(0, p.stock + delta), updatedAt: new Date().toISOString() }
          : p
      ),
    }));
    notify('success', `Stock updated (${delta > 0 ? `+${delta}` : delta}) · ${reason}`);
  };

  const handleCompleteSale = (sale: Sale) => {
    setStore((prev) => {
      const qtyMap = new Map<string, number>();
      for (const item of sale.items) {
        qtyMap.set(item.productId, (qtyMap.get(item.productId) ?? 0) + item.quantity);
      }
      const nextProducts = prev.products.map((p) => {
        const deducted = qtyMap.get(p.id);
        if (!deducted) return p;
        return {
          ...p,
          stock: Math.max(0, p.stock - deducted),
          updatedAt: new Date().toISOString(),
        };
      });
      return {
        ...prev,
        products: nextProducts,
        sales: [sale, ...prev.sales],
        settings: {
          ...prev.settings,
          nextInvoiceSequence: prev.settings.nextInvoiceSequence + 1,
        },
      };
    });
    setInvoiceSale(sale);
    notify('success', `Sale ${sale.invoiceNumber} completed. Stock updated.`);
  };

  const handleDeleteSale = (sale: Sale, restoreStock: boolean) => {
    setStore((prev) => {
      let nextProducts = prev.products;
      if (restoreStock) {
        const restoreMap = new Map<string, number>();
        for (const item of sale.items) {
          restoreMap.set(item.productId, (restoreMap.get(item.productId) ?? 0) + item.quantity);
        }
        nextProducts = prev.products.map((p) => {
          const qty = restoreMap.get(p.id);
          return qty ? { ...p, stock: p.stock + qty, updatedAt: new Date().toISOString() } : p;
        });
      }
      return {
        ...prev,
        products: nextProducts,
        sales: prev.sales.filter((s) => s.id !== sale.id),
      };
    });
    notify('info', `Deleted ${sale.invoiceNumber} and restored stock.`);
  };

  const handleAddPurchase = (purchase: Purchase, updateProductCost: boolean) => {
    setStore((prev) => ({
      ...prev,
      purchases: [purchase, ...prev.purchases],
      products: prev.products.map((p) => {
        if (p.id !== purchase.productId) return p;
        return {
          ...p,
          stock: p.stock + purchase.quantity,
          purchasePrice: updateProductCost ? purchase.unitCost : p.purchasePrice,
          updatedAt: new Date().toISOString(),
        };
      }),
    }));
    notify('success', `Recorded ${purchase.referenceNumber}. Added +${purchase.quantity} units.`);
  };

  const handleTogglePurchaseStatus = (purchaseId: string) => {
    setStore((prev) => ({
      ...prev,
      purchases: prev.purchases.map((p) =>
        p.id === purchaseId
          ? { ...p, paymentStatus: p.paymentStatus === 'Paid' ? 'Pending' : 'Paid' }
          : p
      ),
    }));
  };

  const handleDeletePurchase = (purchase: Purchase) => {
    setStore((prev) => ({
      ...prev,
      purchases: prev.purchases.filter((p) => p.id !== purchase.id),
      products: prev.products.map((p) =>
        p.id === purchase.productId
          ? {
              ...p,
              stock: Math.max(0, p.stock - purchase.quantity),
              updatedAt: new Date().toISOString(),
            }
          : p
      ),
    }));
    notify('info', `Deleted ${purchase.referenceNumber} and adjusted stock.`);
  };

  const handleSaveExpense = (expense: Expense, isNew: boolean) => {
    setStore((prev) => ({
      ...prev,
      expenses: isNew
        ? [expense, ...prev.expenses]
        : prev.expenses.map((e) => (e.id === expense.id ? expense : e)),
    }));
    notify('success', isNew ? 'Expense saved.' : 'Expense updated.');
  };

  const handleDeleteExpense = (expenseId: string) => {
    setStore((prev) => ({
      ...prev,
      expenses: prev.expenses.filter((e) => e.id !== expenseId),
    }));
    notify('info', 'Expense deleted.');
  };

  const handleSaveCustomer = (customer: Customer, isNew: boolean) => {
    setStore((prev) => ({
      ...prev,
      customers: isNew
        ? [customer, ...prev.customers]
        : prev.customers.map((c) => (c.id === customer.id ? customer : c)),
    }));
    notify('success', isNew ? `Added customer "${customer.name}".` : `Updated "${customer.name}".`);
  };

  const handleDeleteCustomer = (id: string) => {
    setStore((prev) => ({
      ...prev,
      customers: prev.customers.filter((c) => c.id !== id),
    }));
    notify('info', 'Customer deleted.');
  };

  const handleSaveSupplier = (supplier: Supplier, isNew: boolean) => {
    setStore((prev) => ({
      ...prev,
      suppliers: isNew
        ? [supplier, ...prev.suppliers]
        : prev.suppliers.map((s) => (s.id === supplier.id ? supplier : s)),
    }));
    notify('success', isNew ? `Added supplier "${supplier.name}".` : `Updated "${supplier.name}".`);
  };

  const handleDeleteSupplier = (id: string) => {
    setStore((prev) => ({
      ...prev,
      suppliers: prev.suppliers.filter((s) => s.id !== id),
    }));
    notify('info', 'Supplier deleted.');
  };

  const handleSaveSettings = (settings: ShopSettings) => {
    setStore((prev) => ({ ...prev, settings }));
    notify('success', 'Shop settings saved.');
  };

  const handleImportStore = (nextStore: StoreState) => {
    setStore(nextStore);
    notify('success', 'Backup restored successfully.');
  };

  const handleResetAllData = () => {
    setStore(createEmptyStore());
    notify('info', 'Workspace cleared.');
  };

  const activeNavLabel = NAV_ITEMS.find((n) => n.key === activeTab)?.label ?? 'Dashboard';

  const sidebarContent = (
    <div className="h-full flex flex-col grad-sidebar text-white">
      {/* Brand */}
      <div className="px-5 py-5 flex items-center justify-between border-b border-white/10">
        <button
          type="button"
          onClick={() => navigate('dashboard')}
          className="text-left min-w-0"
        >
          <span className="font-display text-lg font-bold tracking-tight text-white block truncate">
            {store.settings.shopName || 'Timberline POS'}
          </span>
          <span className="text-[11px] text-teal-200/75 block truncate mt-0.5">
            Furniture Shop & POS
          </span>
        </button>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          className="lg:hidden p-1.5 rounded-lg text-white/70 hover:text-white hover:bg-white/10"
          aria-label="Close navigation menu"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto thin-scroll px-3 py-4 space-y-1">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.key;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => navigate(item.key)}
              className={`w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors whitespace-nowrap ${
                active
                  ? 'bg-white/15 text-white'
                  : 'text-slate-300 hover:bg-white/8 hover:text-white'
              }`}
            >
              <span className="flex items-center gap-3 min-w-0">
                <Icon className={`h-4 w-4 shrink-0 ${active ? 'text-teal-200' : 'text-slate-400'}`} />
                <span className="truncate">{item.label}</span>
              </span>
              {item.key === 'inventory' && lowStockCount > 0 && (
                <span className="text-[11px] font-mono font-semibold text-amber-300 tabular-nums shrink-0">
                  {lowStockCount} low
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Bottom Settings Trigger */}
      <div className="p-3 border-t border-white/10 space-y-1">
        <button
          type="button"
          onClick={() => {
            setSettingsOpen(true);
            setMobileMenuOpen(false);
          }}
          className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium text-slate-300 hover:bg-white/8 hover:text-white transition-colors whitespace-nowrap"
        >
          <Settings className="h-4 w-4 text-slate-400 shrink-0" />
          <span>Settings & Backup</span>
        </button>
        <p className="px-3.5 pt-1 text-[11px] text-teal-200/55">
          Saved locally in this browser
        </p>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#F5F6F8] text-[#111827]">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block lg:w-[252px] lg:shrink-0 lg:sticky lg:top-0 lg:h-screen no-print">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer Overlay */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex no-print">
          <div
            className="fixed inset-0 bg-slate-950/55 backdrop-blur-[1px]"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative w-[272px] max-w-[82vw] h-full z-50 shadow-2xl">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar (Compact 56px — single row) */}
        <header className="sticky top-0 z-30 h-14 bg-white/95 backdrop-blur border-b border-slate-200 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 -ml-2 rounded-lg text-slate-600 hover:bg-slate-100"
              aria-label="Open navigation menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="hidden sm:inline text-slate-400 truncate max-w-[180px]">
                {store.settings.shopName}
              </span>
              <span className="hidden sm:inline text-slate-300">/</span>
              <span className="font-medium text-slate-900 truncate">{activeNavLabel}</span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleQuickAddProduct}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Product
            </button>
            <button
              type="button"
              onClick={() => navigate('pos')}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#0F5257] text-white text-xs font-medium hover:bg-[#0B3F43] transition-colors whitespace-nowrap shrink-0"
            >
              <ShoppingCart className="h-3.5 w-3.5" />
              New Sale
            </button>
          </div>
        </header>

        {/* Workspace Viewport */}
        <main className="flex-1 w-full max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 py-6">
          {activeTab === 'dashboard' && (
            <DashboardView
              products={store.products}
              sales={store.sales}
              purchases={store.purchases}
              expenses={store.expenses}
              currency={store.settings.currency}
              onNavigate={navigate}
              onOpenInventoryCategory={handleOpenInventoryCategory}
              onQuickAddProduct={handleQuickAddProduct}
              onQuickRestock={handleQuickRestock}
              onViewInvoice={setInvoiceSale}
            />
          )}

          {activeTab === 'pos' && (
            <PosView
              products={store.products}
              customers={store.customers}
              settings={store.settings}
              onCompleteSale={handleCompleteSale}
              onQuickAddCustomer={(c) => handleSaveCustomer(c, true)}
              onQuickAddProduct={handleQuickAddProduct}
              onNotify={notify}
            />
          )}

          {activeTab === 'inventory' && (
            <InventoryView
              products={store.products}
              suppliers={store.suppliers}
              currency={store.settings.currency}
              defaultLowStockThreshold={store.settings.defaultLowStockThreshold}
              initialCategoryFilter={inventoryCategoryJump}
              openAddSignal={addProductSignal}
              onClearInitialFilter={() => setInventoryCategoryJump('All')}
              onSaveProduct={handleSaveProduct}
              onDeleteProduct={handleDeleteProduct}
              onAdjustStock={handleAdjustStock}
              onNotify={notify}
            />
          )}

          {activeTab === 'sales' && (
            <SalesView
              sales={store.sales}
              currency={store.settings.currency}
              onViewInvoice={setInvoiceSale}
              onDeleteSale={handleDeleteSale}
              onGoToPos={() => navigate('pos')}
              onNotify={notify}
            />
          )}

          {activeTab === 'purchases' && (
            <PurchasesView
              purchases={store.purchases}
              products={store.products}
              suppliers={store.suppliers}
              currency={store.settings.currency}
              prefillProductId={restockProductId}
              onClearPrefill={() => setRestockProductId(null)}
              onAddPurchase={handleAddPurchase}
              onTogglePurchaseStatus={handleTogglePurchaseStatus}
              onDeletePurchase={handleDeletePurchase}
              onNotify={notify}
            />
          )}

          {activeTab === 'expenses' && (
            <ExpensesView
              expenses={store.expenses}
              currency={store.settings.currency}
              onSaveExpense={handleSaveExpense}
              onDeleteExpense={handleDeleteExpense}
              onNotify={notify}
            />
          )}

          {activeTab === 'customers' && (
            <CustomersView
              customers={store.customers}
              sales={store.sales}
              currency={store.settings.currency}
              onSaveCustomer={handleSaveCustomer}
              onDeleteCustomer={handleDeleteCustomer}
              onNotify={notify}
            />
          )}

          {activeTab === 'suppliers' && (
            <SuppliersView
              suppliers={store.suppliers}
              purchases={store.purchases}
              currency={store.settings.currency}
              onSaveSupplier={handleSaveSupplier}
              onDeleteSupplier={handleDeleteSupplier}
              onNotify={notify}
            />
          )}

          {activeTab === 'reports' && (
            <ReportsView
              products={store.products}
              sales={store.sales}
              purchases={store.purchases}
              expenses={store.expenses}
              currency={store.settings.currency}
              shopName={store.settings.shopName}
              onNotify={notify}
            />
          )}
        </main>
      </div>

      {/* Printable Invoice Modal */}
      <InvoiceModal
        sale={invoiceSale}
        settings={store.settings}
        onClose={() => setInvoiceSale(null)}
      />

      {/* Settings & Backup Modal */}
      <SettingsModal
        open={settingsOpen}
        store={store}
        onClose={() => setSettingsOpen(false)}
        onSaveSettings={handleSaveSettings}
        onImportStore={handleImportStore}
        onResetAllData={handleResetAllData}
        onNotify={notify}
      />

      {/* Toast Stack */}
      <ToastStack
        toasts={toasts}
        onDismiss={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))}
      />
    </div>
  );
}
