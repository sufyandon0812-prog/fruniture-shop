import { FormEvent, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpDown,
  Download,
  Package,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { FurnitureCategory, Product, Supplier } from '../types';
import {
  exportToCsv,
  formatCurrency,
  FURNITURE_CATEGORIES,
  generateId,
} from '../utils/storage';
import { CategoryImage } from './CategoryImage';
import { ConfirmModal } from './ConfirmModal';

interface InventoryViewProps {
  products: Product[];
  suppliers: Supplier[];
  currency: string;
  defaultLowStockThreshold: number;
  initialCategoryFilter: FurnitureCategory | 'All';
  openAddSignal: number;
  onClearInitialFilter: () => void;
  onSaveProduct: (product: Product, isNew: boolean) => void;
  onDeleteProduct: (productId: string) => void;
  onAdjustStock: (productId: string, delta: number, reason: string) => void;
  onNotify: (type: 'success' | 'error' | 'warning' | 'info', message: string) => void;
}

type StockFilter = 'all' | 'in' | 'low' | 'out';
type SortKey = 'name' | 'stock' | 'sellingPrice' | 'purchasePrice';

interface ProductFormState {
  id: string;
  name: string;
  sku: string;
  category: FurnitureCategory;
  material: string;
  dimensions: string;
  supplierId: string;
  purchasePrice: string;
  sellingPrice: string;
  stock: string;
  lowStockThreshold: string;
  notes: string;
}

function makeEmptyForm(
  category: FurnitureCategory,
  defaultThreshold: number,
  productCount: number
): ProductFormState {
  const prefix = category.slice(0, 3).toUpperCase();
  const num = String(productCount + 1).padStart(3, '0');
  return {
    id: '',
    name: '',
    sku: `${prefix}-${num}`,
    category,
    material: '',
    dimensions: '',
    supplierId: '',
    purchasePrice: '',
    sellingPrice: '',
    stock: '0',
    lowStockThreshold: String(defaultThreshold),
    notes: '',
  };
}

export function InventoryView({
  products,
  suppliers,
  currency,
  defaultLowStockThreshold,
  initialCategoryFilter,
  openAddSignal,
  onClearInitialFilter,
  onSaveProduct,
  onDeleteProduct,
  onAdjustStock,
  onNotify,
}: InventoryViewProps) {
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<FurnitureCategory | 'All'>(
    initialCategoryFilter
  );
  const [stockFilter, setStockFilter] = useState<StockFilter>('all');
  const [sortKey, setSortKey] = useState<SortKey>('name');
  const [sortAsc, setSortAsc] = useState(true);

  const [formOpen, setFormOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [form, setForm] = useState<ProductFormState>(() =>
    makeEmptyForm('Sofas', defaultLowStockThreshold, products.length)
  );
  const [formError, setFormError] = useState<string | null>(null);

  const [adjustTarget, setAdjustTarget] = useState<Product | null>(null);
  const [adjustDelta, setAdjustDelta] = useState('1');
  const [adjustMode, setAdjustMode] = useState<'add' | 'remove'>('add');
  const [adjustReason, setAdjustReason] = useState('Manual count adjustment');

  const [deleteTarget, setDeleteTarget] = useState<Product | null>(null);

  useEffect(() => {
    setCategoryFilter(initialCategoryFilter);
    if (initialCategoryFilter !== 'All') {
      onClearInitialFilter();
    }
  }, [initialCategoryFilter, onClearInitialFilter]);

  useEffect(() => {
    if (openAddSignal > 0) {
      openCreateModal();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openAddSignal]);

  const supplierMap = useMemo(
    () => new Map(suppliers.map((s) => [s.id, s.name])),
    [suppliers]
  );

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products
      .filter((p) => {
        if (categoryFilter !== 'All' && p.category !== categoryFilter) return false;
        if (stockFilter === 'out' && p.stock > 0) return false;
        if (stockFilter === 'low' && !(p.stock > 0 && p.stock <= p.lowStockThreshold)) return false;
        if (stockFilter === 'in' && p.stock <= p.lowStockThreshold) return false;
        if (!q) return true;
        const supName = supplierMap.get(p.supplierId)?.toLowerCase() ?? '';
        return (
          p.name.toLowerCase().includes(q) ||
          p.sku.toLowerCase().includes(q) ||
          p.category.toLowerCase().includes(q) ||
          p.material.toLowerCase().includes(q) ||
          supName.includes(q)
        );
      })
      .sort((a, b) => {
        const dir = sortAsc ? 1 : -1;
        if (sortKey === 'name') return a.name.localeCompare(b.name) * dir;
        return (a[sortKey] - b[sortKey]) * dir;
      });
  }, [products, search, categoryFilter, stockFilter, sortKey, sortAsc, supplierMap]);

  const stats = useMemo(() => {
    const totalUnits = products.reduce((s, p) => s + p.stock, 0);
    const totalCost = products.reduce((s, p) => s + p.stock * p.purchasePrice, 0);
    const totalRetail = products.reduce((s, p) => s + p.stock * p.sellingPrice, 0);
    const lowCount = products.filter((p) => p.stock > 0 && p.stock <= p.lowStockThreshold).length;
    const outCount = products.filter((p) => p.stock <= 0).length;
    return { totalUnits, totalCost, totalRetail, lowCount, outCount };
  }, [products]);

  const openCreateModal = () => {
    setEditingProduct(null);
    const cat = categoryFilter === 'All' ? 'Sofas' : categoryFilter;
    setForm(makeEmptyForm(cat, defaultLowStockThreshold, products.length));
    setFormError(null);
    setFormOpen(true);
  };

  const openEditModal = (product: Product) => {
    setEditingProduct(product);
    setForm({
      id: product.id,
      name: product.name,
      sku: product.sku,
      category: product.category,
      material: product.material,
      dimensions: product.dimensions,
      supplierId: product.supplierId,
      purchasePrice: String(product.purchasePrice),
      sellingPrice: String(product.sellingPrice),
      stock: String(product.stock),
      lowStockThreshold: String(product.lowStockThreshold),
      notes: product.notes,
    });
    setFormError(null);
    setFormOpen(true);
  };

  const handleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortAsc(!sortAsc);
    } else {
      setSortKey(key);
      setSortAsc(key === 'name');
    }
  };

  const handleFormSubmit = (e: FormEvent) => {
    e.preventDefault();
    const name = form.name.trim();
    const sku = form.sku.trim();
    const purchasePrice = Number(form.purchasePrice);
    const sellingPrice = Number(form.sellingPrice);
    const stock = Number(form.stock);
    const lowStockThreshold = Number(form.lowStockThreshold);

    if (!name) return setFormError('Product name is required.');
    if (!sku) return setFormError('SKU / product code is required.');
    const duplicateSku = products.find(
      (p) => p.sku.toLowerCase() === sku.toLowerCase() && p.id !== editingProduct?.id
    );
    if (duplicateSku) return setFormError(`SKU "${sku}" is already used by ${duplicateSku.name}.`);
    if (Number.isNaN(purchasePrice) || purchasePrice < 0)
      return setFormError('Purchase price must be 0 or greater.');
    if (Number.isNaN(sellingPrice) || sellingPrice < 0)
      return setFormError('Selling price must be 0 or greater.');
    if (!Number.isInteger(stock) || stock < 0)
      return setFormError('Stock quantity must be a whole number (0 or greater).');
    if (!Number.isInteger(lowStockThreshold) || lowStockThreshold < 0)
      return setFormError('Low-stock threshold must be a whole number (0 or greater).');

    const now = new Date().toISOString();
    const product: Product = {
      id: editingProduct ? editingProduct.id : generateId('prd'),
      name,
      sku,
      category: form.category,
      material: form.material.trim(),
      dimensions: form.dimensions.trim(),
      supplierId: form.supplierId,
      purchasePrice: Number(purchasePrice.toFixed(2)),
      sellingPrice: Number(sellingPrice.toFixed(2)),
      stock,
      lowStockThreshold,
      notes: form.notes.trim(),
      createdAt: editingProduct ? editingProduct.createdAt : now,
      updatedAt: now,
    };

    onSaveProduct(product, !editingProduct);
    setFormOpen(false);
    setEditingProduct(null);
  };

  const handleAdjustSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!adjustTarget) return;
    const qty = Number(adjustDelta);
    if (!Number.isInteger(qty) || qty <= 0) {
      onNotify('error', 'Enter a positive whole number for stock adjustment.');
      return;
    }
    const delta = adjustMode === 'add' ? qty : -qty;
    if (adjustTarget.stock + delta < 0) {
      onNotify('error', `Cannot remove ${qty} units. Only ${adjustTarget.stock} in stock.`);
      return;
    }
    onAdjustStock(adjustTarget.id, delta, adjustReason.trim() || 'Manual adjustment');
    setAdjustTarget(null);
  };

  const handleExportCsv = () => {
    if (filteredProducts.length === 0) {
      onNotify('warning', 'There are no products to export.');
      return;
    }
    exportToCsv(
      'furniture-inventory.csv',
      [
        'SKU',
        'Name',
        'Category',
        'Material',
        'Dimensions',
        'Supplier',
        'Purchase Price',
        'Selling Price',
        'Unit Profit',
        'Stock Qty',
        'Low Stock Threshold',
        'Stock Value (Cost)',
        'Stock Value (Retail)',
      ],
      filteredProducts.map((p) => [
        p.sku,
        p.name,
        p.category,
        p.material,
        p.dimensions,
        supplierMap.get(p.supplierId) ?? '',
        p.purchasePrice.toFixed(2),
        p.sellingPrice.toFixed(2),
        (p.sellingPrice - p.purchasePrice).toFixed(2),
        p.stock,
        p.lowStockThreshold,
        (p.stock * p.purchasePrice).toFixed(2),
        (p.stock * p.sellingPrice).toFixed(2),
      ])
    );
    onNotify('success', 'Inventory CSV exported.');
  };

  const livePurchase = Number(form.purchasePrice) || 0;
  const liveSelling = Number(form.sellingPrice) || 0;
  const liveProfit = liveSelling - livePurchase;
  const liveMargin = liveSelling > 0 ? (liveProfit / liveSelling) * 100 : 0;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            Furniture Inventory
          </h1>
          <p className="mt-1 text-sm text-slate-600 tabular-nums">
            {products.length} products · {stats.totalUnits} total units · Cost{' '}
            {formatCurrency(stats.totalCost, currency)} · Retail{' '}
            {formatCurrency(stats.totalRetail, currency)}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-white border border-slate-200 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="h-4 w-4" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#0F5257] text-white text-sm font-medium hover:bg-[#0B3F43] transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="h-4 w-4" />
            Add Product
          </button>
        </div>
      </div>

      {/* Filters Toolbar */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3">
        <div className="flex flex-col lg:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by product name, SKU, material, or supplier..."
              className="w-full pl-10 pr-4 py-2 text-sm rounded-lg border border-slate-200 bg-slate-50/60 focus:bg-white focus:border-[#0F5257] focus:outline-none transition-colors"
            />
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto">
            {(
              [
                { key: 'all', label: `All (${products.length})` },
                { key: 'in', label: 'In Stock' },
                { key: 'low', label: `Low (${stats.lowCount})` },
                { key: 'out', label: `Out (${stats.outCount})` },
              ] as { key: StockFilter; label: string }[]
            ).map((opt) => (
              <button
                key={opt.key}
                type="button"
                onClick={() => setStockFilter(opt.key)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  stockFilter === opt.key
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Category segmented bar */}
        <div className="flex items-center gap-1.5 overflow-x-auto thin-scroll pb-0.5">
          <button
            type="button"
            onClick={() => setCategoryFilter('All')}
            className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
              categoryFilter === 'All'
                ? 'bg-[#0F5257] text-white border-[#0F5257]'
                : 'bg-white text-slate-600 border-slate-200 hover:text-slate-900 hover:border-slate-300'
            }`}
          >
            All Categories
          </button>
          {FURNITURE_CATEGORIES.map((cat) => {
            const count = products.filter((p) => p.category === cat).length;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                  categoryFilter === cat
                    ? 'bg-[#0F5257] text-white border-[#0F5257]'
                    : 'bg-white text-slate-600 border-slate-200 hover:text-slate-900 hover:border-slate-300'
                }`}
              >
                {cat} ({count})
              </button>
            );
          })}
        </div>
      </div>

      {/* Product Table */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        {filteredProducts.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <Package className="h-10 w-10 text-slate-300 mx-auto mb-3" />
            <h3 className="text-base font-semibold text-slate-800">
              {products.length === 0 ? 'No furniture products yet' : 'No matching products'}
            </h3>
            <p className="mt-1 text-sm text-slate-500 max-w-md mx-auto">
              {products.length === 0
                ? 'Add beds, sofas, chairs, tables, wardrobes, or cabinets with purchase prices, selling prices, and opening stock.'
                : 'Try clearing your search or switching category and stock filters.'}
            </p>
            <div className="mt-5 flex justify-center gap-3">
              {products.length === 0 ? (
                <button
                  type="button"
                  onClick={openCreateModal}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#0F5257] text-white text-sm font-medium hover:bg-[#0B3F43] transition-colors"
                >
                  <Plus className="h-4 w-4" />
                  Add First Product
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setSearch('');
                    setCategoryFilter('All');
                    setStockFilter('all');
                  }}
                  className="px-4 py-2 rounded-lg border border-slate-200 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors"
                >
                  Reset Filters
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="overflow-x-auto thin-scroll">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/75 text-xs font-medium text-slate-500">
                  <th className="text-left px-5 py-3">
                    <button
                      type="button"
                      onClick={() => handleSort('name')}
                      className="inline-flex items-center gap-1 hover:text-slate-800"
                    >
                      Product <ArrowUpDown className="h-3 w-3" />
                    </button>
                  </th>
                  <th className="text-left px-4 py-3">SKU</th>
                  <th className="text-left px-4 py-3">Category</th>
                  <th className="text-right px-4 py-3">
                    <button
                      type="button"
                      onClick={() => handleSort('purchasePrice')}
                      className="inline-flex items-center gap-1 hover:text-slate-800"
                    >
                      Cost <ArrowUpDown className="h-3 w-3" />
                    </button>
                  </th>
                  <th className="text-right px-4 py-3">
                    <button
                      type="button"
                      onClick={() => handleSort('sellingPrice')}
                      className="inline-flex items-center gap-1 hover:text-slate-800"
                    >
                      Price <ArrowUpDown className="h-3 w-3" />
                    </button>
                  </th>
                  <th className="text-right px-4 py-3">Unit Profit</th>
                  <th className="text-right px-4 py-3">
                    <button
                      type="button"
                      onClick={() => handleSort('stock')}
                      className="inline-flex items-center gap-1 hover:text-slate-800"
                    >
                      Stock <ArrowUpDown className="h-3 w-3" />
                    </button>
                  </th>
                  <th className="text-right px-5 py-3">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredProducts.map((p) => {
                  const unitProfit = p.sellingPrice - p.purchasePrice;
                  const margin = p.sellingPrice > 0 ? (unitProfit / p.sellingPrice) * 100 : 0;
                  const isOut = p.stock <= 0;
                  const isLow = !isOut && p.stock <= p.lowStockThreshold;
                  const supName = supplierMap.get(p.supplierId);

                  return (
                    <tr key={p.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="px-5 py-3">
                        <div className="flex items-center gap-3 min-w-[210px]">
                          <div className="h-11 w-14 rounded-lg overflow-hidden bg-slate-100 shrink-0 border border-slate-200/70">
                            <CategoryImage category={p.category} alt={p.name} />
                          </div>
                          <div className="min-w-0">
                            <p className="font-medium text-slate-900 truncate">{p.name}</p>
                            <p className="text-xs text-slate-500 truncate mt-0.5">
                              {[p.material, p.dimensions, supName].filter(Boolean).join(' · ') ||
                                'No specs added'}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-slate-600 whitespace-nowrap">
                        {p.sku}
                      </td>
                      <td className="px-4 py-3 text-slate-700 whitespace-nowrap">{p.category}</td>
                      <td className="px-4 py-3 text-right font-mono text-xs text-slate-600 whitespace-nowrap tabular-nums">
                        {formatCurrency(p.purchasePrice, currency)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-medium text-slate-900 whitespace-nowrap tabular-nums">
                        {formatCurrency(p.sellingPrice, currency)}
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap tabular-nums">
                        <span
                          className={`font-mono text-xs font-medium ${
                            unitProfit >= 0 ? 'text-emerald-700' : 'text-red-700'
                          }`}
                        >
                          {formatCurrency(unitProfit, currency)}
                        </span>
                        <span className="block text-[11px] text-slate-500">
                          {margin.toFixed(0)}% margin
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap tabular-nums">
                        <button
                          type="button"
                          onClick={() => {
                            setAdjustTarget(p);
                            setAdjustMode('add');
                            setAdjustDelta('1');
                            setAdjustReason('Stock count adjustment');
                          }}
                          className="text-right group"
                          title="Click to adjust stock quantity"
                        >
                          <span
                            className={`font-mono text-sm font-semibold underline decoration-dotted underline-offset-2 ${
                              isOut
                                ? 'text-red-700'
                                : isLow
                                  ? 'text-amber-700'
                                  : 'text-slate-900'
                            }`}
                          >
                            {p.stock}
                          </span>
                          <span
                            className={`block text-[11px] ${
                              isOut
                                ? 'text-red-700 font-medium'
                                : isLow
                                  ? 'text-amber-700 font-medium'
                                  : 'text-slate-500'
                            }`}
                          >
                            {isOut ? 'Out of stock' : isLow ? 'Low stock' : 'In stock'}
                          </span>
                        </button>
                      </td>
                      <td className="px-5 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEditModal(p)}
                            className="p-2 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors"
                            aria-label={`Edit ${p.name}`}
                            title="Edit product"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(p)}
                            className="p-2 rounded-lg text-slate-500 hover:text-red-700 hover:bg-red-50 transition-colors"
                            aria-label={`Delete ${p.name}`}
                            title="Delete product"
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

      {/* Add / Edit Product Modal */}
      {formOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-[2px] p-4 no-print"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-2xl max-h-[92vh] rounded-2xl bg-white border border-slate-200 shadow-2xl flex flex-col overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
              <div>
                <h2 className="text-lg font-semibold text-slate-900">
                  {editingProduct ? 'Edit Furniture Product' : 'Add Furniture Product'}
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Set purchase cost, selling price, and low-stock alert threshold.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="p-2 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
                aria-label="Close modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleFormSubmit} className="overflow-y-auto thin-scroll p-6 space-y-5">
              {formError && (
                <div className="flex items-start gap-2 rounded-lg bg-red-50 border border-red-200 px-3.5 py-2.5 text-sm text-red-800">
                  <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                  <span>{formError}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Product Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder="e.g. solid oak king platform bed"
                    className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-200 focus:border-[#0F5257] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Category *
                  </label>
                  <select
                    value={form.category}
                    onChange={(e) =>
                      setForm({ ...form, category: e.target.value as FurnitureCategory })
                    }
                    className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-200 bg-white focus:border-[#0F5257] focus:outline-none"
                  >
                    {FURNITURE_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    SKU / Code *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.sku}
                    onChange={(e) => setForm({ ...form, sku: e.target.value })}
                    placeholder="e.g. BED-001"
                    className="w-full px-3.5 py-2 text-sm font-mono rounded-lg border border-slate-200 focus:border-[#0F5257] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Material / Finish
                  </label>
                  <input
                    type="text"
                    value={form.material}
                    onChange={(e) => setForm({ ...form, material: e.target.value })}
                    placeholder="e.g. Solid Walnut, Linen Fabric"
                    className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-200 focus:border-[#0F5257] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Dimensions
                  </label>
                  <input
                    type="text"
                    value={form.dimensions}
                    onChange={(e) => setForm({ ...form, dimensions: e.target.value })}
                    placeholder="e.g. 200 × 180 × 105 cm"
                    className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-200 focus:border-[#0F5257] focus:outline-none"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Supplier
                  </label>
                  <select
                    value={form.supplierId}
                    onChange={(e) => setForm({ ...form, supplierId: e.target.value })}
                    className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-200 bg-white focus:border-[#0F5257] focus:outline-none"
                  >
                    <option value="">No supplier assigned</option>
                    {suppliers.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Purchase Price ({currency.trim()}) *
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    required
                    value={form.purchasePrice}
                    onChange={(e) => setForm({ ...form, purchasePrice: e.target.value })}
                    placeholder="0.00"
                    className="w-full px-3.5 py-2 text-sm font-mono tabular-nums rounded-lg border border-slate-200 focus:border-[#0F5257] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Selling Price ({currency.trim()}) *
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    required
                    value={form.sellingPrice}
                    onChange={(e) => setForm({ ...form, sellingPrice: e.target.value })}
                    placeholder="0.00"
                    className="w-full px-3.5 py-2 text-sm font-mono tabular-nums rounded-lg border border-slate-200 focus:border-[#0F5257] focus:outline-none"
                  />
                </div>

                {/* Live margin preview */}
                <div className="sm:col-span-2 rounded-lg bg-slate-50 border border-slate-200/80 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs tabular-nums">
                  <span className="text-slate-600">Estimated unit profit</span>
                  <span
                    className={`font-mono font-semibold ${
                      liveProfit >= 0 ? 'text-emerald-700' : 'text-red-700'
                    }`}
                  >
                    {formatCurrency(liveProfit, currency)} ({liveMargin.toFixed(1)}% margin)
                  </span>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Stock Quantity *
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    required
                    value={form.stock}
                    onChange={(e) => setForm({ ...form, stock: e.target.value })}
                    className="w-full px-3.5 py-2 text-sm font-mono tabular-nums rounded-lg border border-slate-200 focus:border-[#0F5257] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Low-Stock Alert Threshold *
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    required
                    value={form.lowStockThreshold}
                    onChange={(e) => setForm({ ...form, lowStockThreshold: e.target.value })}
                    className="w-full px-3.5 py-2 text-sm font-mono tabular-nums rounded-lg border border-slate-200 focus:border-[#0F5257] focus:outline-none"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Notes (Optional)
                  </label>
                  <textarea
                    rows={2}
                    value={form.notes}
                    onChange={(e) => setForm({ ...form, notes: e.target.value })}
                    placeholder="Warranty info, lead time, assembly details..."
                    className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-200 focus:border-[#0F5257] focus:outline-none resize-none"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setFormOpen(false)}
                  className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 text-sm font-medium text-white bg-[#0F5257] rounded-lg hover:bg-[#0B3F43]"
                >
                  {editingProduct ? 'Save Changes' : 'Create Product'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Quick Stock Adjust Modal */}
      {adjustTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-[2px] p-4 no-print"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-sm rounded-2xl bg-white border border-slate-200 shadow-xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
              <div>
                <h3 className="text-base font-semibold text-slate-900">Adjust Stock</h3>
                <p className="text-xs text-slate-500 mt-0.5 truncate max-w-[240px]">
                  {adjustTarget.name} · Current: {adjustTarget.stock}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAdjustTarget(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleAdjustSubmit} className="p-5 space-y-4">
              <div className="grid grid-cols-2 gap-2 p-1 bg-slate-100 rounded-lg">
                <button
                  type="button"
                  onClick={() => setAdjustMode('add')}
                  className={`py-1.5 text-xs font-medium rounded-md transition-colors ${
                    adjustMode === 'add' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                  }`}
                >
                  Add Stock (+)
                </button>
                <button
                  type="button"
                  onClick={() => setAdjustMode('remove')}
                  className={`py-1.5 text-xs font-medium rounded-md transition-colors ${
                    adjustMode === 'remove' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                  }`}
                >
                  Remove Stock (−)
                </button>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">Quantity</label>
                <input
                  type="number"
                  min="1"
                  step="1"
                  required
                  value={adjustDelta}
                  onChange={(e) => setAdjustDelta(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm font-mono tabular-nums rounded-lg border border-slate-200 focus:border-[#0F5257] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">Reason</label>
                <input
                  type="text"
                  value={adjustReason}
                  onChange={(e) => setAdjustReason(e.target.value)}
                  placeholder="Damaged, recount, showroom display..."
                  className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-200 focus:border-[#0F5257] focus:outline-none"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setAdjustTarget(null)}
                  className="px-4 py-2 text-sm font-medium border border-slate-200 rounded-lg text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-sm font-medium rounded-lg bg-[#0F5257] text-white hover:bg-[#0B3F43]"
                >
                  Update Stock
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete confirmation */}
      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete product?"
        message={
          deleteTarget
            ? `Remove "${deleteTarget.name}" (${deleteTarget.sku}) from your inventory? Past sales invoices will remain intact.`
            : ''
        }
        confirmLabel="Delete Product"
        onConfirm={() => {
          if (deleteTarget) {
            onDeleteProduct(deleteTarget.id);
            setDeleteTarget(null);
          }
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
