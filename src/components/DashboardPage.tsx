import { useMemo, useState } from 'react';
import { ArrowRight, Plus, RefreshCw, Search } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useBusinessData } from '../context/BusinessDataContext';
import { formatZar } from '../data/demoDashboard';
import { todayIsoDate } from '../lib/validation';
import type { AppRoute } from '../types/kenvora';

interface DashboardPageProps {
  onNavigate: (route: AppRoute) => void;
}

type ActivityFilter = 'All' | 'Income' | 'Expense' | 'Pending';

interface ActivityRow {
  id: string;
  date: string;
  reference: string;
  counterparty: string;
  category: 'Income' | 'Expense' | 'Pending';
  status: string;
  amountZar: number;
}

interface MonthlyPoint {
  key: string;
  label: string;
  incomeZar: number;
  expenseZar: number;
}

function getRecentSixMonths(): Array<{ key: string; label: string }> {
  const formatter = new Intl.DateTimeFormat('en-ZA', { month: 'short', year: '2-digit' });
  const now = new Date();
  const points: Array<{ key: string; label: string }> = [];
  for (let offset = 5; offset >= 0; offset--) {
    const d = new Date(now.getFullYear(), now.getMonth() - offset, 1);
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    points.push({
      key: `${yyyy}-${mm}`,
      label: formatter.format(d),
    });
  }
  return points;
}

export function DashboardPage({ onNavigate }: DashboardPageProps) {
  const { activeBusiness } = useAuth();
  const {
    customers,
    invoices,
    expenses,
    quotations,
    loadingData,
    refreshBusinessData,
  } = useBusinessData();

  const [filter, setFilter] = useState<ActivityFilter>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const today = todayIsoDate();

  const metrics = useMemo(() => {
    let totalIncome = 0;
    let outstandingInvoices = 0;
    let pastDueCount = 0;
    let totalExpenses = 0;

    for (const inv of invoices) {
      if (inv.status === 'cancelled') continue;
      if (inv.status === 'paid') {
        totalIncome += inv.totalZar;
      } else {
        totalIncome += Math.min(inv.totalZar, inv.amountPaidZar);
        if (inv.status === 'sent' || inv.status === 'overdue') {
          const remaining = Math.max(0, inv.totalZar - inv.amountPaidZar);
          outstandingInvoices += remaining;
          if (remaining > 0 && (inv.status === 'overdue' || inv.dueDate < today)) {
            pastDueCount += 1;
          }
        }
      }
    }

    for (const exp of expenses) {
      if (exp.status !== 'archived') {
        totalExpenses += exp.amountZar;
      }
    }

    const estimatedProfit = totalIncome - totalExpenses;
    const activeCustomers = customers.filter((c) => c.status === 'active').length;
    const activeInvoices = invoices.filter((i) => i.status !== 'cancelled').length;

    return {
      totalIncome,
      outstandingInvoices,
      pastDueCount,
      totalExpenses,
      estimatedProfit,
      activeCustomers,
      activeInvoices,
    };
  }, [customers, invoices, expenses, today]);

  const monthlyCashflow = useMemo<MonthlyPoint[]>(() => {
    const months = getRecentSixMonths();
    const incomeMap = new Map<string, number>();
    const expenseMap = new Map<string, number>();

    for (const inv of invoices) {
      if (inv.status === 'cancelled') continue;
      const monthKey = inv.issueDate.slice(0, 7);
      const collected =
        inv.status === 'paid' ? inv.totalZar : Math.min(inv.totalZar, inv.amountPaidZar);
      incomeMap.set(monthKey, (incomeMap.get(monthKey) || 0) + collected);
    }

    for (const exp of expenses) {
      if (exp.status === 'archived') continue;
      const monthKey = exp.expenseDate.slice(0, 7);
      expenseMap.set(monthKey, (expenseMap.get(monthKey) || 0) + exp.amountZar);
    }

    return months.map((m) => ({
      key: m.key,
      label: m.label,
      incomeZar: incomeMap.get(m.key) || 0,
      expenseZar: expenseMap.get(m.key) || 0,
    }));
  }, [invoices, expenses]);

  const maxMonthlyValue = useMemo(() => {
    let maxVal = 0;
    for (const pt of monthlyCashflow) {
      maxVal = Math.max(maxVal, pt.incomeZar, pt.expenseZar);
    }
    return maxVal;
  }, [monthlyCashflow]);

  const recentActivity = useMemo(() => {
    const rows: ActivityRow[] = [];

    for (const inv of invoices) {
      if (inv.status === 'cancelled') continue;
      rows.push({
        id: inv.invoiceId,
        date: inv.issueDate,
        reference: inv.invoiceNumber,
        counterparty: inv.customerName,
        category: inv.status === 'paid' ? 'Income' : 'Pending',
        status: inv.status,
        amountZar: inv.totalZar,
      });
    }

    for (const exp of expenses) {
      if (exp.status === 'archived') continue;
      rows.push({
        id: exp.expenseId,
        date: exp.expenseDate,
        reference: exp.reference,
        counterparty: exp.supplier,
        category: 'Expense',
        status: exp.status,
        amountZar: exp.amountZar,
      });
    }

    rows.sort((a, b) => b.date.localeCompare(a.date));

    const q = searchQuery.trim().toLowerCase();
    return rows.filter((row) => {
      const matchesFilter = filter === 'All' || row.category === filter;
      const matchesSearch =
        !q ||
        row.counterparty.toLowerCase().includes(q) ||
        row.reference.toLowerCase().includes(q);
      return matchesFilter && matchesSearch;
    });
  }, [invoices, expenses, filter, searchQuery]);

  const kpiCards = [
    {
      id: 'income',
      label: 'Total Income (Collected)',
      value: formatZar(metrics.totalIncome),
      caption: 'Paid invoices & recorded deposits',
    },
    {
      id: 'outstanding',
      label: 'Outstanding Invoices',
      value: formatZar(metrics.outstandingInvoices),
      caption:
        metrics.pastDueCount > 0
          ? `${metrics.pastDueCount} past-due invoice${metrics.pastDueCount > 1 ? 's' : ''} requiring follow-up`
          : 'Unpaid sent & overdue balances',
    },
    {
      id: 'expenses',
      label: 'Operating Expenses',
      value: formatZar(metrics.totalExpenses),
      caption: 'Active recorded business costs',
    },
    {
      id: 'profit',
      label: 'Estimated Net Profit',
      value: formatZar(metrics.estimatedProfit),
      caption: 'Collected revenue minus expenses',
    },
    {
      id: 'customers',
      label: 'Active Customers',
      value: String(metrics.activeCustomers),
      caption: 'Client directory records',
    },
    {
      id: 'invoices',
      label: 'Total Invoices',
      value: String(metrics.activeInvoices),
      caption: `${quotations.length} quotations on record`,
    },
  ];

  return (
    <div className="space-y-8">
      {/* Live Business Workspace Header */}
      {activeBusiness && (
        <section className="bg-white border border-slate-200 rounded-xl p-6">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 border-b border-slate-100">
            <div>
              <div className="text-xs font-medium text-teal-700 mb-1">
                Active Multi-Tenant Workspace · Cloud Firestore
              </div>
              <h2 className="font-display text-xl font-bold text-[#0B1F3A]">
                {activeBusiness.name}
              </h2>
              <div className="text-xs text-slate-500 mt-1 flex flex-wrap items-center gap-2">
                <span>{activeBusiness.industry}</span>
                <span aria-hidden="true">·</span>
                <span>{activeBusiness.province || 'Location not set'}</span>
                <span aria-hidden="true">·</span>
                <span>Currency: {activeBusiness.currency}</span>
                <span aria-hidden="true">·</span>
                <span>
                  VAT:{' '}
                  {activeBusiness.vatRegistered
                    ? activeBusiness.vatNumber || 'Registered'
                    : 'Not registered'}
                </span>
              </div>
            </div>
            <div className="text-left md:text-right">
              <div className="text-xs text-slate-500">Subscription status (read-only)</div>
              <div className="text-sm font-semibold text-[#0B1F3A] mt-0.5 capitalize">
                {activeBusiness.subscriptionTier.replace('_', ' ')} ·{' '}
                {activeBusiness.subscriptionStatus}
              </div>
              <div className="font-mono text-[11px] text-slate-400 mt-0.5">
                businessId: {activeBusiness.businessId}
              </div>
            </div>
          </div>

          <div className="pt-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => onNavigate('/customers')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#0B1F3A] border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Customer</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('/quotations')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#0B1F3A] border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>New Quotation</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('/invoices')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-teal-600 hover:bg-teal-700 rounded-lg transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Create Invoice</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('/expenses')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#0B1F3A] border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Record Expense</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => void refreshBusinessData()}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-[#0B1F3A]"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingData ? 'animate-spin' : ''}`} />
              <span>Refresh figures</span>
            </button>
          </div>
        </section>
      )}

      {/* 6 Live KPI Cards */}
      <section aria-labelledby="live-kpis-heading">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <h2 id="live-kpis-heading" className="font-display text-lg font-bold text-[#0B1F3A]">
            Financial &amp; Operational Overview
          </h2>
          <span className="text-xs font-medium text-slate-500">
            Live ZAR totals from workspace records
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
          {kpiCards.map((metric) => (
            <div
              key={metric.id}
              className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between"
            >
              <div className="text-xs font-medium text-slate-600 mb-2">{metric.label}</div>
              <div className="font-mono text-2xl font-bold text-[#0B1F3A] tabular-nums mb-2">
                {loadingData ? '—' : metric.value}
              </div>
              <div
                className={`text-xs ${
                  metric.id === 'outstanding' && metrics.pastDueCount > 0
                    ? 'text-red-700 font-medium'
                    : 'text-slate-500'
                }`}
              >
                {metric.caption}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 6-Month Cashflow Overview */}
      <section aria-labelledby="cashflow-heading" className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
          <div>
            <h2 id="cashflow-heading" className="font-display text-lg font-bold text-[#0B1F3A]">
              6-Month Revenue vs. Expenses
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Monthly collected ZAR income compared against operating expenses
            </p>
          </div>
          <div className="flex items-center gap-4 text-xs text-slate-600">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-teal-600 inline-block" />
              <span>Collected Income</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-[#0B1F3A] inline-block" />
              <span>Expenses</span>
            </span>
          </div>
        </div>

        <div className="pt-5 grid grid-cols-2 sm:grid-cols-6 gap-4 items-end">
          {monthlyCashflow.map((point) => {
            const incomePct =
              maxMonthlyValue > 0 ? Math.max(4, Math.round((point.incomeZar / maxMonthlyValue) * 100)) : 4;
            const expensePct =
              maxMonthlyValue > 0 ? Math.max(4, Math.round((point.expenseZar / maxMonthlyValue) * 100)) : 4;

            return (
              <div key={point.key} className="space-y-2">
                <div className="h-28 bg-slate-50 border border-slate-100 rounded-lg px-3 py-2 flex items-end justify-center gap-2">
                  <div
                    className="w-5 bg-teal-600 rounded-t transition-all"
                    style={{ height: point.incomeZar > 0 ? `${incomePct}%` : '3px' }}
                    title={`Income: ${formatZar(point.incomeZar)}`}
                  />
                  <div
                    className="w-5 bg-[#0B1F3A] rounded-t transition-all"
                    style={{ height: point.expenseZar > 0 ? `${expensePct}%` : '3px' }}
                    title={`Expenses: ${formatZar(point.expenseZar)}`}
                  />
                </div>
                <div className="text-center">
                  <div className="text-xs font-semibold text-[#0B1F3A]">{point.label}</div>
                  <div className="font-mono text-[11px] text-teal-700 tabular-nums">
                    +{formatZar(point.incomeZar)}
                  </div>
                  <div className="font-mono text-[11px] text-slate-500 tabular-nums">
                    -{formatZar(point.expenseZar)}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Live Recent Transactions Ledger */}
      <section
        aria-labelledby="live-tx-heading"
        className="bg-white border border-slate-200 rounded-xl overflow-hidden"
      >
        <div className="p-5 sm:p-6 border-b border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h2 id="live-tx-heading" className="font-display text-lg font-bold text-[#0B1F3A]">
              Recent Transactions
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Invoices and expenses recorded for {activeBusiness?.name}
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search party or reference..."
                aria-label="Filter transactions"
                className="w-full sm:w-52 pl-9 pr-3 py-1.5 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>

            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
              {(['All', 'Income', 'Expense', 'Pending'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setFilter(tab)}
                  className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    filter === tab
                      ? 'bg-white text-[#0B1F3A] shadow-sm'
                      : 'text-slate-600 hover:text-[#0B1F3A]'
                  }`}
                >
                  {tab}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-600">
                <th className="py-3 px-5">Date</th>
                <th className="py-3 px-5">Reference</th>
                <th className="py-3 px-5">Counterparty</th>
                <th className="py-3 px-5">Type</th>
                <th className="py-3 px-5">Status</th>
                <th className="py-3 px-5 text-right">Amount (ZAR)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {loadingData ? (
                <tr>
                  <td colSpan={6} className="py-8 px-5 text-center text-sm text-slate-500">
                    Loading workspace records...
                  </td>
                </tr>
              ) : recentActivity.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 px-5 text-center text-sm text-slate-500">
                    {invoices.length === 0 && expenses.length === 0
                      ? 'No live transactions recorded yet. Add a customer, issue an invoice, or record an expense above to populate your ledger.'
                      : 'No transactions match your current filter.'}
                  </td>
                </tr>
              ) : (
                recentActivity.slice(0, 15).map((tx) => (
                  <tr key={tx.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3 px-5 font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap">
                      {tx.date}
                    </td>
                    <td className="py-3 px-5 font-mono text-xs font-medium text-[#0B1F3A] whitespace-nowrap">
                      {tx.reference}
                    </td>
                    <td className="py-3 px-5 text-slate-800">{tx.counterparty}</td>
                    <td className="py-3 px-5 text-xs text-slate-600">{tx.category}</td>
                    <td className="py-3 px-5 text-xs font-medium capitalize">
                      <span
                        className={
                          tx.status === 'paid' || tx.status === 'recorded' || tx.status === 'reimbursed'
                            ? 'text-teal-700'
                            : tx.status === 'overdue'
                              ? 'text-red-700'
                              : 'text-amber-700'
                        }
                      >
                        {tx.status}
                      </span>
                    </td>
                    <td className="py-3 px-5 text-right font-mono text-sm font-medium text-[#0B1F3A] tabular-nums whitespace-nowrap">
                      {tx.category === 'Expense'
                        ? `- ${formatZar(tx.amountZar)}`
                        : formatZar(tx.amountZar)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-slate-500">
          <span>
            Showing {Math.min(recentActivity.length, 15)} of {recentActivity.length} workspace entries
          </span>
          <button
            type="button"
            onClick={() => onNavigate('/reports')}
            className="inline-flex items-center gap-1 font-medium text-teal-700 hover:underline"
          >
            <span>Open Financial &amp; VAT Reports</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </section>
    </div>
  );
}
