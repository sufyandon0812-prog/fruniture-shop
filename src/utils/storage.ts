import { ExpenseCategory, FurnitureCategory, ShopSettings, StoreState } from '../types';

export const STORAGE_KEY = 'timberline_furniture_pos_v1';

export const FURNITURE_CATEGORIES: FurnitureCategory[] = [
  'Beds',
  'Sofas',
  'Chairs',
  'Tables',
  'Wardrobes',
  'Cabinets',
];

export const EXPENSE_CATEGORIES: ExpenseCategory[] = [
  'Rent',
  'Salaries',
  'Delivery',
  'Utilities',
  'Marketing',
  'Maintenance',
  'Other',
];

export const CATEGORY_IMAGES: Record<FurnitureCategory, string> = {
  Beds: '/src/assets/images/furniture_bed_1798090038221.jpg',
  Sofas: '/src/assets/images/furniture_sofa_1798090038284.jpg',
  Chairs: '/src/assets/images/furniture_chair_1798090039140.jpg',
  Tables: '/src/assets/images/furniture_table_1798090038853.jpg',
  Wardrobes: '/src/assets/images/furniture_wardrobe_1798090040112.jpg',
  Cabinets: '/src/assets/images/furniture_cabinet_1798090039495.jpg',
};

export const CATEGORY_DESCRIPTIONS: Record<FurnitureCategory, string> = {
  Beds: 'Platform, upholstered & storage frames',
  Sofas: 'Sectionals, loveseats & lounge sofas',
  Chairs: 'Dining, accent & ergonomic seating',
  Tables: 'Dining, coffee, console & work tables',
  Wardrobes: 'Sliding, hinged & modular closets',
  Cabinets: 'Sideboards, TV units & display storage',
};

export const CURRENCY_OPTIONS = [
  { code: '$', label: 'USD ($)' },
  { code: '€', label: 'EUR (€)' },
  { code: '£', label: 'GBP (£)' },
  { code: 'Rs ', label: 'PKR / LKR (Rs)' },
  { code: '₹', label: 'INR (₹)' },
  { code: 'AED ', label: 'AED' },
  { code: 'SAR ', label: 'SAR' },
  { code: 'C$', label: 'CAD (C$)' },
  { code: 'A$', label: 'AUD (A$)' },
];

export const DEFAULT_SETTINGS: ShopSettings = {
  shopName: 'Timberline Furniture',
  tagline: 'Fine Home Furnishings & Showroom',
  address: '',
  phone: '',
  email: '',
  taxId: '',
  currency: '$',
  defaultTaxRate: 0,
  defaultLowStockThreshold: 3,
  invoiceFooter: 'Thank you for your business. Please keep this invoice for warranty and delivery service.',
  nextInvoiceSequence: 1001,
};

export function createEmptyStore(): StoreState {
  return {
    version: 1,
    products: [],
    customers: [],
    suppliers: [],
    sales: [],
    purchases: [],
    expenses: [],
    settings: { ...DEFAULT_SETTINGS },
  };
}

export function loadStore(): { state: StoreState; error: string | null } {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return { state: createEmptyStore(), error: null };
    }
    const parsed = JSON.parse(raw) as Partial<StoreState>;
    return {
      state: {
        version: 1,
        products: Array.isArray(parsed.products) ? parsed.products : [],
        customers: Array.isArray(parsed.customers) ? parsed.customers : [],
        suppliers: Array.isArray(parsed.suppliers) ? parsed.suppliers : [],
        sales: Array.isArray(parsed.sales) ? parsed.sales : [],
        purchases: Array.isArray(parsed.purchases) ? parsed.purchases : [],
        expenses: Array.isArray(parsed.expenses) ? parsed.expenses : [],
        settings: {
          ...DEFAULT_SETTINGS,
          ...(parsed.settings && typeof parsed.settings === 'object' ? parsed.settings : {}),
        },
      },
      error: null,
    };
  } catch (err) {
    console.error('Failed to read localStorage:', err);
    return {
      state: createEmptyStore(),
      error: 'Saved browser data could not be loaded. Starting with a fresh workspace.',
    };
  }
}

export function saveStore(state: StoreState): boolean {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch (err) {
    console.error('Failed to save to localStorage:', err);
    return false;
  }
}

export function validateImportedStore(data: unknown): StoreState | null {
  if (!data || typeof data !== 'object') return null;
  const obj = data as Partial<StoreState>;
  if (
    !Array.isArray(obj.products) ||
    !Array.isArray(obj.customers) ||
    !Array.isArray(obj.suppliers) ||
    !Array.isArray(obj.sales) ||
    !Array.isArray(obj.purchases) ||
    !Array.isArray(obj.expenses)
  ) {
    return null;
  }
  return {
    version: 1,
    products: obj.products,
    customers: obj.customers,
    suppliers: obj.suppliers,
    sales: obj.sales,
    purchases: obj.purchases,
    expenses: obj.expenses,
    settings: {
      ...DEFAULT_SETTINGS,
      ...(obj.settings && typeof obj.settings === 'object' ? obj.settings : {}),
    },
  };
}

export function generateId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
}

export function formatCurrency(amount: number, currency: string): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  const sign = safe < 0 ? '-' : '';
  const abs = Math.abs(safe);
  const formatted = abs.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return `${sign}${currency}${formatted}`;
}

export function formatNumber(value: number): string {
  const safe = Number.isFinite(value) ? value : 0;
  return safe.toLocaleString('en-US');
}

export function formatDate(isoOrDate: string): string {
  if (!isoOrDate) return '—';
  const d = new Date(isoOrDate.includes('T') ? isoOrDate : `${isoOrDate}T00:00:00`);
  if (Number.isNaN(d.getTime())) return isoOrDate;
  return d.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function formatDateTime(iso: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function todayInputDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function exportToCsv(filename: string, headers: string[], rows: (string | number)[][]): void {
  const escape = (cell: string | number) => {
    const str = String(cell ?? '');
    if (str.includes('"') || str.includes(',') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const csv = [headers.map(escape).join(','), ...rows.map((r) => r.map(escape).join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function downloadJson(filename: string, data: unknown): void {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
