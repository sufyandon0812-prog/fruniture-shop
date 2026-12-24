import { FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import {
  Minus,
  Package,
  Plus,
  Printer,
  Search,
  ShoppingCart,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import {
  Customer,
  FurnitureCategory,
  PaymentMethod,
  Product,
  Sale,
  SaleItem,
  ShopSettings,
} from '../types';
import {
  formatCurrency,
  FURNITURE_CATEGORIES,
  generateId,
  todayInputDate,
} from '../utils/storage';
import { CategoryImage } from './CategoryImage';

interface CartEntry {
  productId: string;
  quantity: number;
}

interface PosViewProps {
  products: Product[];
  customers: Customer[];
  settings: ShopSettings;
  onCompleteSale: (sale: Sale) => void;
  onQuickAddCustomer: (customer: Customer) => void;
  onQuickAddProduct: () => void;
  onNotify: (type: 'success' | 'error' | 'warning' | 'info', message: string) => void;
}

const PAYMENT_METHODS: PaymentMethod[] = ['Cash', 'Card', 'Bank Transfer', 'Credit'];

export function PosView({
  products,
  customers,
  settings,
  onCompleteSale,
  onQuickAddCustomer,
  onQuickAddProduct,
  onNotify,
}: PosViewProps) {
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<FurnitureCategory | 'All'>('All');
  const [cart, setCart] = useState<CartEntry[]>([]);
  const [customerId, setCustomerId] = useState('');
  const [discountType, setDiscountType] = useState<'percent' | 'fixed'>('percent');
  const [discountInput, setDiscountInput] = useState('');
  const [taxRateInput, setTaxRateInput] = useState(String(settings.defaultTaxRate));
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('Cash');
  const [amountPaidInput, setAmountPaidInput] = useState('');
  const [notes, setNotes] = useState('');

  useEffect(() => {
    setTaxRateInput(String(settings.defaultTaxRate));
  }, [settings.defaultTaxRate]);

  const [quickCustOpen, setQuickCustOpen] = useState(false);
  const [custName, setCustName] = useState('');
  const [custPhone, setCustPhone] = useState('');
  const [custAddress, setCustAddress] = useState('');

  const cartSectionRef = useRef<HTMLDivElement>(null);

  const productMap = useMemo(() => new Map(products.map((p) => [p.id, p])), [products]);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (categoryFilter !== 'All' && p.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        p.material.toLowerCase().includes(q)
      );
    });
  }, [products, search, categoryFilter]);

  const cartDetailed = useMemo(() => {
    return cart
      .map((entry) => {
        const product = productMap.get(entry.productId);
        if (!product) return null;
        return { product, quantity: Math.min(entry.quantity, product.stock) };
      })
      .filter((x): x is { product: Product; quantity: number } => x !== null && x.quantity > 0);
  }, [cart, productMap]);

  const totalUnitsInCart = cartDetailed.reduce((s, e) => s + e.quantity, 0);
  const subtotal = cartDetailed.reduce((s, e) => s + e.product.sellingPrice * e.quantity, 0);
  const totalCost = cartDetailed.reduce((s, e) => s + e.product.purchasePrice * e.quantity, 0);

  const discountVal = Math.max(0, Number(discountInput) || 0);
  const discountAmount = Math.min(
    subtotal,
    discountType === 'percent' ? subtotal * (Math.min(100, discountVal) / 100) : discountVal
  );

  const taxableBase = Math.max(0, subtotal - discountAmount);
  const taxRate = Math.max(0, Math.min(100, Number(taxRateInput) || 0));
  const taxAmount = taxableBase * (taxRate / 100);
  const grandTotal = Number((taxableBase + taxAmount).toFixed(2));
  const grossProfit = Number((taxableBase - totalCost).toFixed(2));

  const parsedPaid = amountPaidInput.trim() === '' ? (paymentMethod === 'Credit' ? 0 : grandTotal) : Math.max(0, Number(amountPaidInput) || 0);
  const changeDue = Math.max(0, parsedPaid - grandTotal);
  const balanceDue = Math.max(0, grandTotal - parsedPaid);

  const addToCart = (product: Product) => {
    if (product.stock <= 0) {
      onNotify('warning', `${product.name} is out of stock.`);
      return;
    }
    setCart((prev) => {
      const existing = prev.find((i) => i.productId === product.id);
      if (existing) {
        if (existing.quantity >= product.stock) {
          onNotify('warning', `Only ${product.stock} unit(s) of ${product.name} available.`);
          return prev;
        }
        return prev.map((i) =>
          i.productId === product.id ? { ...i, quantity: i.quantity + 1 } : i
        );
      }
      return [...prev, { productId: product.id, quantity: 1 }];
    });
  };

  const updateQty = (productId: string, newQty: number) => {
    const product = productMap.get(productId);
    if (!product) return;
    if (newQty <= 0) {
      setCart((prev) => prev.filter((i) => i.productId !== productId));
      return;
    }
    if (newQty > product.stock) {
      onNotify('warning', `Maximum available stock is ${product.stock}.`);
      setCart((prev) =>
        prev.map((i) => (i.productId === productId ? { ...i, quantity: product.stock } : i))
      );
      return;
    }
    setCart((prev) =>
      prev.map((i) => (i.productId === productId ? { ...i, quantity: newQty } : i))
    );
  };

  const clearCart = () => {
    setCart([]);
    setDiscountInput('');
    setAmountPaidInput('');
    setNotes('');
  };

  const handleCheckout = () => {
    if (cartDetailed.length === 0) {
      onNotify('warning', 'Add at least one furniture item to the cart.');
      return;
    }

    const selectedCustomer = customers.find((c) => c.id === customerId);
    const items: SaleItem[] = cartDetailed.map(({ product, quantity }) => ({
      productId: product.id,
      productName: product.name,
      sku: product.sku,
      category: product.category,
      quantity,
      unitPrice: product.sellingPrice,
      unitCost: product.purchasePrice,
      lineTotal: Number((product.sellingPrice * quantity).toFixed(2)),
    }));

    const invoiceNumber = `INV-${settings.nextInvoiceSequence}`;
    const sale: Sale = {
      id: generateId('sal'),
      invoiceNumber,
      date: todayInputDate(),
      customerId: selectedCustomer?.id ?? '',
      customerName: selectedCustomer?.name ?? 'Walk-in Customer',
      customerPhone: selectedCustomer?.phone ?? '',
      customerAddress: selectedCustomer?.address ?? '',
      items,
      subtotal: Number(subtotal.toFixed(2)),
      discountType,
      discountValue: discountVal,
      discountAmount: Number(discountAmount.toFixed(2)),
      taxRate,
      taxAmount: Number(taxAmount.toFixed(2)),
      total: grandTotal,
      totalCost: Number(totalCost.toFixed(2)),
      grossProfit,
      paymentMethod,
      amountPaid: Number(parsedPaid.toFixed(2)),
      changeDue: Number(changeDue.toFixed(2)),
      notes: notes.trim(),
      createdAt: new Date().toISOString(),
    };

    onCompleteSale(sale);
    clearCart();
    setCustomerId('');
  };

  const handleQuickCustomerSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = custName.trim();
    if (!trimmed) return;
    const customer: Customer = {
      id: generateId('cus'),
      name: trimmed,
      phone: custPhone.trim(),
      email: '',
      address: custAddress.trim(),
      notes: '',
      createdAt: new Date().toISOString(),
    };
    onQuickAddCustomer(customer);
    setCustomerId(customer.id);
    setCustName('');
    setCustPhone('');
    setCustAddress('');
    setQuickCustOpen(false);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            POS Billing
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Select furniture items, apply discounts, deduct stock, and print invoices.
          </p>
        </div>

        {totalUnitsInCart > 0 && (
          <button
            type="button"
            onClick={() => cartSectionRef.current?.scrollIntoView({ behavior: 'smooth' })}
            className="lg:hidden inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#0F5257] text-white text-sm font-medium shadow-sm whitespace-nowrap shrink-0"
          >
            <ShoppingCart className="h-4 w-4" />
            Cart ({totalUnitsInCart}) · {formatCurrency(grandTotal, settings.currency)}
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Product Picker */}
        <div className="lg:col-span-7 xl:col-span-8 space-y-4">
          <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3">
            <div className="relative">
              <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search furniture by name, SKU, or material..."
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
                All
              </button>
              {FURNITURE_CATEGORIES.map((cat) => (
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

          {filteredProducts.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 px-6 py-16 text-center">
              <Package className="h-10 w-10 text-slate-300 mx-auto mb-3" />
              <h3 className="text-base font-semibold text-slate-800">
                {products.length === 0 ? 'Add products to start billing' : 'No matching items'}
              </h3>
              <p className="mt-1 text-sm text-slate-500 max-w-md mx-auto">
                {products.length === 0
                  ? 'Your catalog is empty. Add furniture items with prices and stock quantities first.'
                  : 'Try a different keyword or select another category.'}
              </p>
              {products.length === 0 && (
                <button
                  type="button"
                  onClick={onQuickAddProduct}
                  className="mt-5 inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#0F5257] text-white text-sm font-medium hover:bg-[#0B3F43]"
                >
                  <Plus className="h-4 w-4" />
                  Add First Product
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
              {filteredProducts.map((p) => {
                const inCart = cart.find((c) => c.productId === p.id)?.quantity ?? 0;
                const isOut = p.stock <= 0;
                const isLow = !isOut && p.stock <= p.lowStockThreshold;

                return (
                  <button
                    key={p.id}
                    type="button"
                    disabled={isOut}
                    onClick={() => addToCart(p)}
                    className={`group text-left bg-white rounded-2xl border overflow-hidden transition-all flex flex-col ${
                      isOut
                        ? 'border-slate-200 opacity-60 cursor-not-allowed'
                        : inCart > 0
                          ? 'border-[#0F5257] ring-1 ring-[#0F5257]/20'
                          : 'border-slate-200 hover:border-[#0F5257]/50'
                    }`}
                  >
                    <div className="relative aspect-[4/3] w-full bg-slate-100 overflow-hidden">
                      <CategoryImage
                        category={p.category}
                        alt={p.name}
                        className="w-full h-full object-cover transition-transform duration-200 group-hover:scale-[1.03]"
                      />
                      {inCart > 0 && (
                        <div className="absolute top-2.5 right-2.5 h-7 min-w-[28px] px-2 rounded-lg bg-[#0F5257] text-white text-xs font-mono font-semibold flex items-center justify-center shadow-sm">
                          ×{inCart}
                        </div>
                      )}
                    </div>
                    <div className="p-3.5 flex-1 flex flex-col justify-between gap-2">
                      <div>
                        <p className="text-xs text-slate-500">
                          {p.category} · <span className="font-mono">{p.sku}</span>
                        </p>
                        <h3 className="text-sm font-semibold text-slate-900 mt-0.5 line-clamp-1">
                          {p.name}
                        </h3>
                      </div>
                      <div className="flex items-end justify-between gap-2 pt-2 border-t border-slate-100 tabular-nums">
                        <span className="font-mono text-base font-bold text-slate-900">
                          {formatCurrency(p.sellingPrice, settings.currency)}
                        </span>
                        <span
                          className={`text-xs font-medium ${
                            isOut
                              ? 'text-red-700'
                              : isLow
                                ? 'text-amber-700'
                                : 'text-emerald-700'
                          }`}
                        >
                          {isOut ? 'Out of stock' : `${p.stock} left`}
                        </span>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Right: Checkout Cart */}
        <aside
          ref={cartSectionRef}
          className="lg:col-span-5 xl:col-span-4 bg-white rounded-2xl border border-slate-200 lg:sticky lg:top-6 overflow-hidden flex flex-col"
        >
          <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <ShoppingCart className="h-4 w-4 text-[#0F5257]" />
              <h2 className="text-base font-semibold text-slate-900">
                Current Bill ({totalUnitsInCart})
              </h2>
            </div>
            {cart.length > 0 && (
              <button
                type="button"
                onClick={clearCart}
                className="text-xs font-medium text-red-700 hover:text-red-800"
              >
                Clear
              </button>
            )}
          </div>

          <div className="p-5 space-y-5">
            {/* Customer selector */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-medium text-slate-700">Customer</label>
                <button
                  type="button"
                  onClick={() => setQuickCustOpen(true)}
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#0F5257] hover:text-[#0B3F43]"
                >
                  <UserPlus className="h-3.5 w-3.5" />
                  New
                </button>
              </div>
              <select
                value={customerId}
                onChange={(e) => setCustomerId(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 bg-white focus:border-[#0F5257] focus:outline-none"
              >
                <option value="">Walk-in Customer</option>
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                    {c.phone ? ` · ${c.phone}` : ''}
                  </option>
                ))}
              </select>
            </div>

            {/* Cart items */}
            <div className="max-h-[260px] overflow-y-auto thin-scroll -mx-1 px-1">
              {cartDetailed.length === 0 ? (
                <div className="py-8 text-center border border-dashed border-slate-200 rounded-xl">
                  <p className="text-sm font-medium text-slate-600">Cart is empty</p>
                  <p className="text-xs text-slate-400 mt-1">
                    Click any furniture card to add it to this bill.
                  </p>
                </div>
              ) : (
                <ul className="divide-y divide-slate-100">
                  {cartDetailed.map(({ product, quantity }) => (
                    <li key={product.id} className="py-3 first:pt-0 last:pb-0">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-slate-900 truncate">
                            {product.name}
                          </p>
                          <p className="text-xs text-slate-500 font-mono tabular-nums mt-0.5">
                            {formatCurrency(product.sellingPrice, settings.currency)} each
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => updateQty(product.id, 0)}
                          className="p-1 text-slate-400 hover:text-red-700"
                          aria-label={`Remove ${product.name}`}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <div className="mt-2 flex items-center justify-between gap-2">
                        <div className="inline-flex items-center border border-slate-200 rounded-lg">
                          <button
                            type="button"
                            onClick={() => updateQty(product.id, quantity - 1)}
                            className="p-1.5 text-slate-600 hover:bg-slate-50 rounded-l-lg"
                            aria-label="Decrease quantity"
                          >
                            <Minus className="h-3.5 w-3.5" />
                          </button>
                          <span className="px-3 text-xs font-mono font-semibold tabular-nums">
                            {quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() => updateQty(product.id, quantity + 1)}
                            className="p-1.5 text-slate-600 hover:bg-slate-50 rounded-r-lg"
                            aria-label="Increase quantity"
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </button>
                        </div>
                        <span className="font-mono text-sm font-semibold text-slate-900 tabular-nums">
                          {formatCurrency(product.sellingPrice * quantity, settings.currency)}
                        </span>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* Discount & Tax */}
            <div className="grid grid-cols-2 gap-3 pt-3 border-t border-slate-100">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-medium text-slate-700">Discount</label>
                  <div className="inline-flex text-[11px] font-medium border border-slate-200 rounded overflow-hidden">
                    <button
                      type="button"
                      onClick={() => setDiscountType('percent')}
                      className={`px-1.5 py-0.5 ${
                        discountType === 'percent' ? 'bg-[#0F5257] text-white' : 'text-slate-600'
                      }`}
                    >
                      %
                    </button>
                    <button
                      type="button"
                      onClick={() => setDiscountType('fixed')}
                      className={`px-1.5 py-0.5 ${
                        discountType === 'fixed' ? 'bg-[#0F5257] text-white' : 'text-slate-600'
                      }`}
                    >
                      {settings.currency.trim()}
                    </button>
                  </div>
                </div>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={discountInput}
                  onChange={(e) => setDiscountInput(e.target.value)}
                  placeholder="0"
                  className="w-full px-3 py-1.5 text-sm font-mono tabular-nums rounded-lg border border-slate-200 focus:border-[#0F5257] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Tax (%)</label>
                <input
                  type="number"
                  min="0"
                  max="100"
                  step="0.1"
                  value={taxRateInput}
                  onChange={(e) => setTaxRateInput(e.target.value)}
                  placeholder="0"
                  className="w-full px-3 py-1.5 text-sm font-mono tabular-nums rounded-lg border border-slate-200 focus:border-[#0F5257] focus:outline-none"
                />
              </div>
            </div>

            {/* Payment Method & Tendered */}
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Payment Method
                </label>
                <div className="grid grid-cols-2 gap-1.5">
                  {PAYMENT_METHODS.map((method) => (
                    <button
                      key={method}
                      type="button"
                      onClick={() => setPaymentMethod(method)}
                      className={`px-2.5 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap ${
                        paymentMethod === method
                          ? 'bg-[#0F5257] text-white border-[#0F5257]'
                          : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      {method}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Amount Paid ({settings.currency.trim()})
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={amountPaidInput}
                  onChange={(e) => setAmountPaidInput(e.target.value)}
                  placeholder={paymentMethod === 'Credit' ? '0.00' : grandTotal.toFixed(2)}
                  className="w-full px-3 py-1.5 text-sm font-mono tabular-nums rounded-lg border border-slate-200 focus:border-[#0F5257] focus:outline-none"
                />
              </div>

              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Delivery date or invoice notes (optional)"
                className="w-full px-3 py-1.5 text-xs rounded-lg border border-slate-200 focus:border-[#0F5257] focus:outline-none"
              />
            </div>

            {/* Totals Breakdown */}
            <div className="space-y-1.5 pt-3 border-t border-slate-200 text-sm tabular-nums">
              <div className="flex justify-between text-slate-600">
                <span>Subtotal</span>
                <span className="font-mono">{formatCurrency(subtotal, settings.currency)}</span>
              </div>
              {discountAmount > 0 && (
                <div className="flex justify-between text-emerald-700">
                  <span>Discount</span>
                  <span className="font-mono">
                    −{formatCurrency(discountAmount, settings.currency)}
                  </span>
                </div>
              )}
              {taxAmount > 0 && (
                <div className="flex justify-between text-slate-600">
                  <span>Tax ({taxRate}%)</span>
                  <span className="font-mono">{formatCurrency(taxAmount, settings.currency)}</span>
                </div>
              )}
              <div className="flex justify-between pt-2 border-t border-slate-100 text-lg font-bold text-slate-900">
                <span>Grand Total</span>
                <span className="font-mono">{formatCurrency(grandTotal, settings.currency)}</span>
              </div>
              {cartDetailed.length > 0 && (
                <>
                  <div className="flex justify-between text-xs text-slate-500">
                    <span>Estimated Profit</span>
                    <span className="font-mono text-emerald-700">
                      {formatCurrency(grossProfit, settings.currency)}
                    </span>
                  </div>
                  {changeDue > 0 && (
                    <div className="flex justify-between text-xs text-slate-600">
                      <span>Change Due</span>
                      <span className="font-mono font-medium">
                        {formatCurrency(changeDue, settings.currency)}
                      </span>
                    </div>
                  )}
                  {balanceDue > 0 && (
                    <div className="flex justify-between text-xs font-semibold text-amber-700">
                      <span>Balance Due</span>
                      <span className="font-mono">
                        {formatCurrency(balanceDue, settings.currency)}
                      </span>
                    </div>
                  )}
                </>
              )}
            </div>

            <button
              type="button"
              onClick={handleCheckout}
              disabled={cartDetailed.length === 0}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl grad-showroom text-white text-sm font-semibold hover:opacity-95 disabled:opacity-40 disabled:cursor-not-allowed transition-opacity"
            >
              <Printer className="h-4 w-4" />
              Complete Sale & Print Invoice
            </button>
          </div>
        </aside>
      </div>

      {/* Quick Add Customer Modal */}
      {quickCustOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-[2px] p-4 no-print"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-sm rounded-2xl bg-white border border-slate-200 shadow-xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
              <h3 className="text-base font-semibold text-slate-900">Quick Add Customer</h3>
              <button
                type="button"
                onClick={() => setQuickCustOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleQuickCustomerSubmit} className="p-5 space-y-3.5">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Full Name *
                </label>
                <input
                  type="text"
                  required
                  value={custName}
                  onChange={(e) => setCustName(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 focus:border-[#0F5257] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Phone</label>
                <input
                  type="text"
                  value={custPhone}
                  onChange={(e) => setCustPhone(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 focus:border-[#0F5257] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Delivery Address
                </label>
                <input
                  type="text"
                  value={custAddress}
                  onChange={(e) => setCustAddress(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 focus:border-[#0F5257] focus:outline-none"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setQuickCustOpen(false)}
                  className="px-4 py-2 text-sm font-medium border border-slate-200 rounded-lg text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-sm font-medium rounded-lg bg-[#0F5257] text-white hover:bg-[#0B3F43]"
                >
                  Save & Select
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
