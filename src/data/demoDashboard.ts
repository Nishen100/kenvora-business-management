import type { DemoMetricCard, DemoTransaction } from '../types/kenvora';

export function formatZar(amount: number): string {
  return new Intl.NumberFormat('en-ZA', {
    style: 'currency',
    currency: 'ZAR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

export const DEMO_METRICS: ReadonlyArray<DemoMetricCard> = [
  {
    id: 'total-income',
    label: 'Total Income (DEMO)',
    value: formatZar(148450),
    caption: 'Illustrative monthly receipts · Not live ledger data',
    isDemo: true,
  },
  {
    id: 'outstanding-invoices',
    label: 'Outstanding Invoices (DEMO)',
    value: formatZar(34200),
    caption: 'Sample unpaid receivables · Invoices arrive in Phase 2',
    isDemo: true,
  },
  {
    id: 'expenses',
    label: 'Expenses (DEMO)',
    value: formatZar(62180),
    caption: 'Sample operating costs · Expense capture arrives in Phase 2',
    isDemo: true,
  },
  {
    id: 'estimated-profit',
    label: 'Estimated Profit (DEMO)',
    value: formatZar(86270),
    caption: 'Illustrative net margin · Calculated from demo totals',
    isDemo: true,
  },
  {
    id: 'customer-count',
    label: 'Customer Count (DEMO)',
    value: '28',
    caption: 'Sample client directory · CRM module arrives in Phase 2',
    isDemo: true,
  },
  {
    id: 'invoice-count',
    label: 'Invoice Count (DEMO)',
    value: '47',
    caption: 'Sample billing count · Billing engine arrives in Phase 2',
    isDemo: true,
  },
];

export const DEMO_TRANSACTIONS: ReadonlyArray<DemoTransaction> = [
  {
    id: 'demo-tx-1',
    date: '14 Dec 2026',
    reference: 'DEMO-INV-1042',
    counterparty: 'Meridian Supply Co.',
    category: 'Income',
    amountZar: 18450.0,
    status: 'Paid',
    isDemo: true,
  },
  {
    id: 'demo-tx-2',
    date: '12 Dec 2026',
    reference: 'DEMO-EXP-0388',
    counterparty: 'Atlas Packaging Group',
    category: 'Expense',
    amountZar: 6820.5,
    status: 'Recorded',
    isDemo: true,
  },
  {
    id: 'demo-tx-3',
    date: '10 Dec 2026',
    reference: 'DEMO-INV-1041',
    counterparty: 'Harborview Industrial Supply',
    category: 'Pending',
    amountZar: 22900.0,
    status: 'Pending',
    isDemo: true,
  },
  {
    id: 'demo-tx-4',
    date: '07 Dec 2026',
    reference: 'DEMO-EXP-0385',
    counterparty: 'Metro Utilities & Services',
    category: 'Expense',
    amountZar: 4390.0,
    status: 'Recorded',
    isDemo: true,
  },
  {
    id: 'demo-tx-5',
    date: '04 Dec 2026',
    reference: 'DEMO-INV-1039',
    counterparty: 'Summit Fleet Maintenance',
    category: 'Income',
    amountZar: 31250.0,
    status: 'Paid',
    isDemo: true,
  },
  {
    id: 'demo-tx-6',
    date: '01 Dec 2026',
    reference: 'DEMO-INV-1035',
    counterparty: 'Horizon Tech Solutions',
    category: 'Pending',
    amountZar: 11300.0,
    status: 'Overdue',
    isDemo: true,
  },
];
