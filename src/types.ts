export type FurnitureCategory =
  | 'Beds'
  | 'Sofas'
  | 'Chairs'
  | 'Tables'
  | 'Wardrobes'
  | 'Cabinets';

export type NavTab =
  | 'dashboard'
  | 'pos'
  | 'inventory'
  | 'sales'
  | 'purchases'
  | 'expenses'
  | 'customers'
  | 'suppliers'
  | 'reports';

export type PaymentMethod = 'Cash' | 'Card' | 'Bank Transfer' | 'Credit';

export type ExpenseCategory =
  | 'Rent'
  | 'Salaries'
  | 'Delivery'
  | 'Utilities'
  | 'Marketing'
  | 'Maintenance'
  | 'Other';

export type DateRangeKey = 'today' | '7d' | '30d' | 'month' | 'all';

export interface Product {
  id: string;
  name: string;
  sku: string;
  category: FurnitureCategory;
  material: string;
  dimensions: string;
  supplierId: string;
  purchasePrice: number;
  sellingPrice: number;
  stock: number;
  lowStockThreshold: number;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface Customer {
  id: string;
  name: string;
  phone: string;
  email: string;
  address: string;
  notes: string;
  createdAt: string;
}

export interface Supplier {
  id: string;
  name: string;
  contactPerson: string;
  phone: string;
  email: string;
  address: string;
  paymentTerms: string;
  notes: string;
  createdAt: string;
}

export interface SaleItem {
  productId: string;
  productName: string;
  sku: string;
  category: FurnitureCategory;
  quantity: number;
  unitPrice: number;
  unitCost: number;
  lineTotal: number;
}

export interface Sale {
  id: string;
  invoiceNumber: string;
  date: string;
  customerId: string;
  customerName: string;
  customerPhone: string;
  customerAddress: string;
  items: SaleItem[];
  subtotal: number;
  discountType: 'percent' | 'fixed';
  discountValue: number;
  discountAmount: number;
  taxRate: number;
  taxAmount: number;
  total: number;
  totalCost: number;
  grossProfit: number;
  paymentMethod: PaymentMethod;
  amountPaid: number;
  changeDue: number;
  notes: string;
  createdAt: string;
}

export interface Purchase {
  id: string;
  referenceNumber: string;
  date: string;
  supplierId: string;
  supplierName: string;
  productId: string;
  productName: string;
  sku: string;
  quantity: number;
  unitCost: number;
  totalCost: number;
  paymentStatus: 'Paid' | 'Pending';
  notes: string;
  createdAt: string;
}

export interface Expense {
  id: string;
  date: string;
  category: ExpenseCategory;
  description: string;
  amount: number;
  paymentMethod: Exclude<PaymentMethod, 'Credit'>;
  reference: string;
  createdAt: string;
}

export interface ShopSettings {
  shopName: string;
  tagline: string;
  address: string;
  phone: string;
  email: string;
  taxId: string;
  currency: string;
  defaultTaxRate: number;
  defaultLowStockThreshold: number;
  invoiceFooter: string;
  nextInvoiceSequence: number;
}

export interface StoreState {
  version: number;
  products: Product[];
  customers: Customer[];
  suppliers: Supplier[];
  sales: Sale[];
  purchases: Purchase[];
  expenses: Expense[];
  settings: ShopSettings;
}

export interface ToastItem {
  id: string;
  type: 'success' | 'error' | 'warning' | 'info';
  message: string;
}
