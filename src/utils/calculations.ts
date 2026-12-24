import { DateRangeKey, Expense, FurnitureCategory, Product, Purchase, Sale } from '../types';
import { FURNITURE_CATEGORIES } from './storage';

export function getDateRangeBounds(range: DateRangeKey): { start: number | null; end: number | null } {
  const now = new Date();
  const endOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999).getTime();

  if (range === 'all') return { start: null, end: null };

  if (range === 'today') {
    const start = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0).getTime();
    return { start, end: endOfToday };
  }

  if (range === '7d') {
    const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6, 0, 0, 0, 0).getTime();
    return { start, end: endOfToday };
  }

  if (range === '30d') {
    const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 29, 0, 0, 0, 0).getTime();
    return { start, end: endOfToday };
  }

  // 'month'
  const start = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0).getTime();
  return { start, end: endOfToday };
}

export function isDateInRange(dateStr: string, range: DateRangeKey): boolean {
  if (range === 'all') return true;
  const { start, end } = getDateRangeBounds(range);
  const ts = new Date(dateStr.includes('T') ? dateStr : `${dateStr}T12:00:00`).getTime();
  if (Number.isNaN(ts)) return false;
  if (start !== null && ts < start) return false;
  if (end !== null && ts > end) return false;
  return true;
}

export interface FinancialSummary {
  totalSales: number;
  totalTaxCollected: number;
  totalDiscounts: number;
  totalCogs: number;
  grossProfit: number;
  totalExpenses: number;
  totalPurchases: number;
  netProfit: number;
  profitMargin: number;
  invoiceCount: number;
  unitsSold: number;
  inventoryUnits: number;
  inventoryCostValue: number;
  inventoryRetailValue: number;
  potentialMargin: number;
  lowStockCount: number;
  outOfStockCount: number;
}

export function computeFinancialSummary(
  products: Product[],
  sales: Sale[],
  purchases: Purchase[],
  expenses: Expense[],
  range: DateRangeKey = 'all'
): FinancialSummary {
  const filteredSales = sales.filter((s) => isDateInRange(s.date, range));
  const filteredPurchases = purchases.filter((p) => isDateInRange(p.date, range));
  const filteredExpenses = expenses.filter((e) => isDateInRange(e.date, range));

  const totalSales = filteredSales.reduce((sum, s) => sum + s.total, 0);
  const totalTaxCollected = filteredSales.reduce((sum, s) => sum + s.taxAmount, 0);
  const totalDiscounts = filteredSales.reduce((sum, s) => sum + s.discountAmount, 0);
  const totalCogs = filteredSales.reduce((sum, s) => sum + s.totalCost, 0);
  const revenueExTax = filteredSales.reduce((sum, s) => sum + (s.subtotal - s.discountAmount), 0);
  const grossProfit = revenueExTax - totalCogs;
  const totalExpenses = filteredExpenses.reduce((sum, e) => sum + e.amount, 0);
  const totalPurchases = filteredPurchases.reduce((sum, p) => sum + p.totalCost, 0);
  const netProfit = grossProfit - totalExpenses;
  const profitMargin = revenueExTax > 0 ? (netProfit / revenueExTax) * 100 : 0;
  const unitsSold = filteredSales.reduce(
    (sum, s) => sum + s.items.reduce((acc, item) => acc + item.quantity, 0),
    0
  );

  const inventoryUnits = products.reduce((sum, p) => sum + p.stock, 0);
  const inventoryCostValue = products.reduce((sum, p) => sum + p.stock * p.purchasePrice, 0);
  const inventoryRetailValue = products.reduce((sum, p) => sum + p.stock * p.sellingPrice, 0);
  const potentialMargin = inventoryRetailValue - inventoryCostValue;
  const lowStockCount = products.filter((p) => p.stock > 0 && p.stock <= p.lowStockThreshold).length;
  const outOfStockCount = products.filter((p) => p.stock <= 0).length;

  return {
    totalSales,
    totalTaxCollected,
    totalDiscounts,
    totalCogs,
    grossProfit,
    totalExpenses,
    totalPurchases,
    netProfit,
    profitMargin,
    invoiceCount: filteredSales.length,
    unitsSold,
    inventoryUnits,
    inventoryCostValue,
    inventoryRetailValue,
    potentialMargin,
    lowStockCount,
    outOfStockCount,
  };
}

export interface DailyTrendPoint {
  key: string;
  label: string;
  sales: number;
  grossProfit: number;
  expenses: number;
  netProfit: number;
}

export function buildTrendSeries(
  sales: Sale[],
  expenses: Expense[],
  days = 7
): DailyTrendPoint[] {
  const map = new Map<string, DailyTrendPoint>();
  const now = new Date();

  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const label = d.toLocaleDateString('en-US', days <= 7 ? { weekday: 'short' } : { month: 'short', day: 'numeric' });
    map.set(key, { key, label, sales: 0, grossProfit: 0, expenses: 0, netProfit: 0 });
  }

  for (const s of sales) {
    const key = s.date.slice(0, 10);
    const point = map.get(key);
    if (point) {
      point.sales += s.total;
      point.grossProfit += s.grossProfit;
    }
  }

  for (const e of expenses) {
    const key = e.date.slice(0, 10);
    const point = map.get(key);
    if (point) {
      point.expenses += e.amount;
    }
  }

  return Array.from(map.values()).map((pt) => ({
    ...pt,
    netProfit: pt.grossProfit - pt.expenses,
  }));
}

export interface CategoryStat {
  category: FurnitureCategory;
  productCount: number;
  stockUnits: number;
  stockCostValue: number;
  stockRetailValue: number;
  unitsSold: number;
  revenue: number;
  grossProfit: number;
  lowStockCount: number;
}

export function computeCategoryStats(products: Product[], sales: Sale[]): CategoryStat[] {
  const statsMap = new Map<FurnitureCategory, CategoryStat>();
  for (const category of FURNITURE_CATEGORIES) {
    statsMap.set(category, {
      category,
      productCount: 0,
      stockUnits: 0,
      stockCostValue: 0,
      stockRetailValue: 0,
      unitsSold: 0,
      revenue: 0,
      grossProfit: 0,
      lowStockCount: 0,
    });
  }

  for (const p of products) {
    const entry = statsMap.get(p.category);
    if (!entry) continue;
    entry.productCount += 1;
    entry.stockUnits += p.stock;
    entry.stockCostValue += p.stock * p.purchasePrice;
    entry.stockRetailValue += p.stock * p.sellingPrice;
    if (p.stock <= p.lowStockThreshold) {
      entry.lowStockCount += 1;
    }
  }

  for (const s of sales) {
    for (const item of s.items) {
      const entry = statsMap.get(item.category);
      if (!entry) continue;
      entry.unitsSold += item.quantity;
      entry.revenue += item.lineTotal;
      entry.grossProfit += item.lineTotal - item.unitCost * item.quantity;
    }
  }

  return FURNITURE_CATEGORIES.map((c) => statsMap.get(c)!);
}
