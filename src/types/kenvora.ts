export type AppRoute =
  | '/'
  | '/register'
  | '/login'
  | '/forgot-password'
  | '/setup'
  | '/dashboard'
  | '/customers'
  | '/products'
  | '/invoices'
  | '/quotations'
  | '/expenses'
  | '/reports'
  | '/subscription'
  | '/settings';

export const PROTECTED_ROUTES: ReadonlyArray<AppRoute> = [
  '/setup',
  '/dashboard',
  '/customers',
  '/products',
  '/invoices',
  '/quotations',
  '/expenses',
  '/reports',
  '/subscription',
  '/settings',
];

export const AUTH_ROUTES: ReadonlyArray<AppRoute> = [
  '/login',
  '/register',
  '/forgot-password',
];

export const INDUSTRIES = [
  'Retail & E-Commerce',
  'Professional Services & Consulting',
  'Trades, Construction & Maintenance',
  'Hospitality, Food & Beverage',
  'Logistics, Transport & Courier',
  'Manufacturing & Fabrication',
  'Health, Wellness & Beauty',
  'Technology & Digital Services',
  'Agriculture & Agri-Processing',
  'Education & Training',
  'Other Business',
] as const;

export const EXPENSE_CATEGORIES = [
  'Operations',
  'Stock & Materials',
  'Transport & Fuel',
  'Rent & Utilities',
  'Software & Telecoms',
  'Marketing',
  'Professional Fees',
  'Other',
] as const;

export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number];
export type SubscriptionTier = 'free_trial' | 'starter' | 'growth';
export type SubscriptionStatus = 'trial' | 'active' | 'past_due' | 'cancelled';
export type BillingInterval = 'monthly' | 'annual';
export type MemberRole = 'owner' | 'manager' | 'staff';

export interface SubscriptionPlanDefinition {
  id: SubscriptionTier;
  name: string;
  tagline: string;
  availabilityLabel: string;
  monthlyPriceUsd: number;
  annualPriceUsd: number;
  annualMonthlyEquivalentUsd: number;
  limitsSummary: string;
  features: ReadonlyArray<string>;
  ctaLabel: string;
  isAvailableNow: boolean;
}

export const SUBSCRIPTION_PLANS: ReadonlyArray<SubscriptionPlanDefinition> = [
  {
    id: 'free_trial',
    name: 'Free Trial',
    tagline: 'Test Kenvora on the Firebase Spark free tier with one business workspace.',
    availabilityLabel: 'Available Today',
    monthlyPriceUsd: 0,
    annualPriceUsd: 0,
    annualMonthlyEquivalentUsd: 0,
    limitsSummary: '1 business · Up to 25 customers · 20 invoices/mo · 1 user',
    features: [
      '1 isolated business workspace (tax & VAT ready)',
      'Customers, Products & Services, Quotations & Tax Invoices',
      'Expense ledger, live dashboard & CSV export',
    ],
    ctaLabel: 'Start Free Trial',
    isAvailableNow: true,
  },
  {
    id: 'starter',
    name: 'Starter',
    tagline: 'For growing sole proprietors and small trading teams invoicing in ZAR.',
    availabilityLabel: 'USD via PayPal · Save 20% Annually',
    monthlyPriceUsd: 14.99,
    annualPriceUsd: 143.9,
    annualMonthlyEquivalentUsd: 11.99,
    limitsSummary: 'Up to 2 businesses · 250 customers · 150 invoices/mo · 3 users',
    features: [
      'Up to 2 isolated business workspaces',
      'Recurring invoice reminders & payment tracking',
      'Standard VAT & tax summary reports & print layouts',
    ],
    ctaLabel: 'Choose Starter',
    isAvailableNow: false,
  },
  {
    id: 'growth',
    name: 'Growth',
    tagline: 'For multi-entity businesses with dedicated staff access and audit controls.',
    availabilityLabel: 'USD via PayPal · Save 20% Annually',
    monthlyPriceUsd: 29.99,
    annualPriceUsd: 287.9,
    annualMonthlyEquivalentUsd: 23.99,
    limitsSummary: 'Up to 10 businesses · Unlimited customers & invoices · 10 users',
    features: [
      'Up to 10 multi-tenant business workspaces',
      'Role-based access for owners, managers & staff',
      'Automated billing, priority support & full audit history',
    ],
    ctaLabel: 'Choose Growth',
    isAvailableNow: false,
  },
];

export interface UserProfile {
  uid: string;
  fullName: string;
  email: string;
  phone?: string;
  activeBusinessId?: string;
  createdAt: unknown;
  updatedAt: unknown;
}

export interface Business {
  businessId: string;
  ownerId: string;
  name: string;
  industry: string;
  registrationNumber?: string;
  vatNumber?: string;
  vatRegistered: boolean;
  email: string;
  phone?: string;
  address?: string;
  city?: string;
  province?: string;
  currency: 'ZAR';
  subscriptionTier: SubscriptionTier;
  subscriptionStatus: SubscriptionStatus;
  billingInterval?: BillingInterval;
  trialEndsAt?: unknown;
  currentPeriodEnd?: unknown;
  cancelAtPeriodEnd?: boolean;
  paystackCustomerCode?: string;
  paystackSubscriptionCode?: string;
  createdAt: unknown;
  updatedAt: unknown;
}

export type BillingPaymentStatus = 'paid' | 'pending' | 'failed' | 'refunded';

export interface BillingHistoryRecord {
  paymentId: string;
  businessId: string;
  reference: string;
  tier: SubscriptionTier;
  billingInterval: BillingInterval;
  amountZar: number;
  currency: 'ZAR';
  status: BillingPaymentStatus;
  paidAt?: unknown;
  periodStart?: unknown;
  periodEnd?: unknown;
  invoiceUrl?: string;
  createdAt: unknown;
}

export interface BusinessFormInput {
  name: string;
  industry: string;
  registrationNumber: string;
  vatRegistered: boolean;
  vatNumber: string;
  email: string;
  phone: string;
  address: string;
  city: string;
  province: string;
}

export interface Customer {
  customerId: string;
  businessId: string;
  createdBy: string;
  name: string;
  contactPerson: string;
  email: string;
  phone: string;
  vatNumber: string;
  address: string;
  city: string;
  province: string;
  status: 'active' | 'archived';
  createdAt: unknown;
  updatedAt: unknown;
}

export interface CustomerFormInput {
  name: string;
  contactPerson: string;
  email: string;
  phone: string;
  vatNumber: string;
  address: string;
  city: string;
  province: string;
}

export interface Product {
  productId: string;
  businessId: string;
  createdBy: string;
  name: string;
  sku: string;
  type: 'service' | 'product';
  unit: string;
  unitPriceZar: number;
  vatRate: 0 | 15;
  description: string;
  status: 'active' | 'archived';
  createdAt: unknown;
  updatedAt: unknown;
}

export interface ProductFormInput {
  name: string;
  sku: string;
  type: 'service' | 'product';
  unit: string;
  unitPriceZar: string;
  vatRate: 0 | 15;
  description: string;
}

export interface LineItem {
  description: string;
  quantity: number;
  unitPriceZar: number;
  vatRate: 0 | 15;
}

export type QuotationStatus = 'draft' | 'sent' | 'accepted' | 'declined' | 'converted';

export interface Quotation {
  quotationId: string;
  businessId: string;
  createdBy: string;
  quoteNumber: string;
  customerId: string;
  customerName: string;
  issueDate: string;
  validUntil: string;
  items: LineItem[];
  subtotalZar: number;
  vatTotalZar: number;
  totalZar: number;
  notes: string;
  status: QuotationStatus;
  convertedInvoiceId?: string;
  createdAt: unknown;
  updatedAt: unknown;
}

export type InvoiceStatus = 'draft' | 'sent' | 'paid' | 'overdue' | 'cancelled';

export interface Invoice {
  invoiceId: string;
  businessId: string;
  createdBy: string;
  invoiceNumber: string;
  customerId: string;
  customerName: string;
  issueDate: string;
  dueDate: string;
  items: LineItem[];
  subtotalZar: number;
  vatTotalZar: number;
  totalZar: number;
  amountPaidZar: number;
  notes: string;
  status: InvoiceStatus;
  sourceQuotationId?: string;
  createdAt: unknown;
  updatedAt: unknown;
}

export interface Expense {
  expenseId: string;
  businessId: string;
  createdBy: string;
  expenseDate: string;
  reference: string;
  supplier: string;
  category: ExpenseCategory;
  amountZar: number;
  vatIncluded: boolean;
  vatAmountZar: number;
  notes: string;
  status: 'recorded' | 'reimbursed' | 'archived';
  createdAt: unknown;
  updatedAt: unknown;
}

export interface ExpenseFormInput {
  expenseDate: string;
  reference: string;
  supplier: string;
  category: ExpenseCategory;
  amountZar: string;
  vatIncluded: boolean;
  notes: string;
  status: 'recorded' | 'reimbursed';
}

export interface DemoMetricCard {
  id: string;
  label: string;
  value: string;
  caption: string;
  isDemo: true;
}

export interface DemoTransaction {
  id: string;
  date: string;
  reference: string;
  counterparty: string;
  category: 'Income' | 'Expense' | 'Pending';
  amountZar: number;
  status: 'Paid' | 'Pending' | 'Overdue' | 'Recorded';
  isDemo: true;
}
