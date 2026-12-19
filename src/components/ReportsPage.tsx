import { useMemo, useState } from 'react';
import { Download, Lock, Printer } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useBusinessData } from '../context/BusinessDataContext';
import { formatZar } from '../data/demoDashboard';
import {
  canAccessFeature,
  getPlanForTier,
  resolveEffectiveTier,
} from '../lib/entitlements';
import { todayIsoDate } from '../lib/validation';
import type { AppRoute } from '../types/kenvora';
import { EntitlementBanner, EntitlementModal } from './EntitlementBanner';

interface ReportsPageProps {
  onNavigate: (route: AppRoute) => void;
}

type ReportPeriod = 'all' | 'this_month' | 'last_3_months' | 'this_year' | 'custom';

function computePeriodBounds(
  period: ReportPeriod,
  customStart: string,
  customEnd: string
): { start: string; end: string } {
  const now = new Date();
  const today = todayIsoDate();

  if (period === 'this_month') {
    const start = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`;
    return { start, end: today };
  }
  if (period === 'last_3_months') {
    const d = new Date(now.getFullYear(), now.getMonth() - 2, 1);
    const start = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`;
    return { start, end: today };
  }
  if (period === 'this_year') {
    return { start: `${now.getFullYear()}-01-01`, end: today };
  }
  if (period === 'custom') {
    return { start: customStart || '1900-01-01', end: customEnd || '2999-12-31' };
  }
  return { start: '1900-01-01', end: '2999-12-31' };
}

export function ReportsPage({ onNavigate }: ReportsPageProps) {
  const { activeBusiness } = useAuth();
  const { invoices, expenses, quotations, customers, loadingData } = useBusinessData();

  const [period, setPeriod] = useState<ReportPeriod>('all');
  const [customStart, setCustomStart] = useState(() => `${new Date().getFullYear()}-01-01`);
  const [customEnd, setCustomEnd] = useState(() => todayIsoDate());
  const [gatedNotice, setGatedNotice] = useState<{ title: string; description: string } | null>(
    null
  );

  const tier = activeBusiness?.subscriptionTier || 'free_trial';
  const status = activeBusiness?.subscriptionStatus || 'trial';
  const effectiveTier = resolveEffectiveTier(tier, status);
  const effectivePlan = getPlanForTier(effectiveTier);
  const canExportCsv = canAccessFeature(tier, 'csv_export', status);
  const canViewVatReports = canAccessFeature(tier, 'vat_reports', status);
  const canPrintLayouts = canAccessFeature(tier, 'print_layouts', status);

  const bounds = useMemo(
    () => computePeriodBounds(period, customStart, customEnd),
    [period, customStart, customEnd]
  );

  const scopedInvoices = useMemo(
    () =>
      invoices.filter(
        (inv) => inv.issueDate >= bounds.start && inv.issueDate <= bounds.end
      ),
    [invoices, bounds]
  );

  const scopedExpenses = useMemo(
    () =>
      expenses.filter(
        (exp) =>
          exp.status !== 'archived' &&
          exp.expenseDate >= bounds.start &&
          exp.expenseDate <= bounds.end
      ),
    [expenses, bounds]
  );

  const financials = useMemo(() => {
    let paidRevenue = 0;
    let outstandingReceivables = 0;
    let overdueReceivables = 0;
    let outputVat = 0;
    let standardRatedSales = 0;
    let zeroRatedSales = 0;

    for (const inv of scopedInvoices) {
      if (inv.status === 'cancelled' || inv.status === 'draft') continue;
      outputVat += inv.vatTotalZar;

      for (const line of inv.items) {
        const lineExcl = line.quantity * line.unitPriceZar;
        if (line.vatRate === 15) {
          standardRatedSales += lineExcl;
        } else {
          zeroRatedSales += lineExcl;
        }
      }

      if (inv.status === 'paid') {
        paidRevenue += inv.totalZar;
      } else {
        paidRevenue += Math.min(inv.totalZar, inv.amountPaidZar);
        const balance = Math.max(0, inv.totalZar - inv.amountPaidZar);
        outstandingReceivables += balance;
        if (inv.status === 'overdue') {
          overdueReceivables += balance;
        }
      }
    }

    let totalExpenses = 0;
    let inputVat = 0;
    const categoryTotals = new Map<string, number>();

    for (const exp of scopedExpenses) {
      totalExpenses += exp.amountZar;
      inputVat += exp.vatAmountZar;
      categoryTotals.set(
        exp.category,
        (categoryTotals.get(exp.category) || 0) + exp.amountZar
      );
    }

    const netProfit = paidRevenue - totalExpenses;
    const netVatPosition = outputVat - inputVat;

    return {
      paidRevenue,
      outstandingReceivables,
      overdueReceivables,
      totalExpenses,
      netProfit,
      outputVat,
      inputVat,
      netVatPosition,
      standardRatedSales,
      zeroRatedSales,
      categoryBreakdown: Array.from(categoryTotals.entries()).sort((a, b) => b[1] - a[1]),
    };
  }, [scopedInvoices, scopedExpenses]);

  const handlePrintSummary = () => {
    if (!canPrintLayouts) {
      setGatedNotice({
        title: 'Print-ready layouts require Starter or Growth',
        description: `Your ${effectivePlan.name} plan keeps all report figures visible on screen. Upgrade to unlock formatted print summaries and document print layouts.`,
      });
      return;
    }
    window.print();
  };

  const handleExportCsv = () => {
    if (!canExportCsv) {
      setGatedNotice({
        title: 'CSV export is unavailable on your current plan',
        description: `Upgrade from ${effectivePlan.name} to export your invoices and expenses ledger as CSV.`,
      });
      return;
    }
    const rows: string[] = [
      'Type,Date,Reference,Party,CategoryOrStatus,VAT_ZAR,Total_ZAR',
    ];

    for (const inv of scopedInvoices) {
      rows.push(
        [
          'Invoice',
          inv.issueDate,
          `"${inv.invoiceNumber}"`,
          `"${inv.customerName.replace(/"/g, '""')}"`,
          inv.status,
          inv.vatTotalZar.toFixed(2),
          inv.totalZar.toFixed(2),
        ].join(',')
      );
    }

    for (const exp of scopedExpenses) {
      rows.push(
        [
          'Expense',
          exp.expenseDate,
          `"${exp.reference.replace(/"/g, '""')}"`,
          `"${exp.supplier.replace(/"/g, '""')}"`,
          `"${exp.category}"`,
          exp.vatAmountZar.toFixed(2),
          (-exp.amountZar).toFixed(2),
        ].join(',')
      );
    }

    const blob = new Blob([rows.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${(activeBusiness?.name || 'kenvora').toLowerCase().replace(/[^a-z0-9]+/g, '-')}-ledger-${period}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  if (loadingData) {
    return (
      <div className="space-y-4">
        <div className="h-28 bg-white border border-slate-200 rounded-xl animate-pulse" />
        <div className="h-64 bg-white border border-slate-200 rounded-xl animate-pulse" />
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 print:hidden">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {(
              [
                { id: 'all', label: 'All Time' },
                { id: 'this_month', label: 'This Month' },
                { id: 'last_3_months', label: 'Last 3 Months' },
                { id: 'this_year', label: 'This Year' },
                { id: 'custom', label: 'Custom' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setPeriod(tab.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  period === tab.id
                    ? 'bg-white text-[#0B1F3A] shadow-sm'
                    : 'text-slate-600 hover:text-[#0B1F3A]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {period === 'custom' && (
            <div className="flex items-center gap-2">
              <input
                type="date"
                aria-label="Start date"
                value={customStart}
                onChange={(e) => setCustomStart(e.target.value)}
                className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg font-mono bg-white"
              />
              <span className="text-xs text-slate-500">to</span>
              <input
                type="date"
                aria-label="End date"
                value={customEnd}
                onChange={(e) => setCustomEnd(e.target.value)}
                className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg font-mono bg-white"
              />
            </div>
          )}
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={handlePrintSummary}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs sm:text-sm font-semibold text-[#0B1F3A] bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            {canPrintLayouts ? (
              <Printer className="w-4 h-4" />
            ) : (
              <Lock className="w-4 h-4 text-slate-500" />
            )}
            <span>Print Summary</span>
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            className={`inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
              canExportCsv
                ? 'text-white bg-[#0B1F3A] hover:bg-[#122E54]'
                : 'text-[#0B1F3A] bg-white border border-slate-300 hover:bg-slate-50'
            }`}
          >
            {canExportCsv ? (
              <Download className="w-4 h-4" />
            ) : (
              <Lock className="w-4 h-4 text-slate-500" />
            )}
            <span>Download Ledger CSV</span>
          </button>
        </div>
      </div>

      <p className="text-xs text-slate-500">
        Financial summary for{' '}
        <span className="font-semibold text-[#0B1F3A]">{activeBusiness?.name}</span> ·{' '}
        {scopedInvoices.length} invoices &amp; {scopedExpenses.length} active expenses
        {period !== 'all' ? ` (${bounds.start} to ${bounds.end})` : ''}.
      </p>

      {/* Profit & Receivables Summary */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs font-medium text-slate-500 mb-1.5">Collected Revenue</div>
          <div className="font-mono text-xl font-bold text-[#0B1F3A] tabular-nums">
            {formatZar(financials.paidRevenue)}
          </div>
          <div className="text-xs text-slate-500 mt-1">Paid invoices &amp; deposits</div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs font-medium text-slate-500 mb-1.5">Outstanding Receivables</div>
          <div className="font-mono text-xl font-bold text-[#0B1F3A] tabular-nums">
            {formatZar(financials.outstandingReceivables)}
          </div>
          <div className="text-xs text-red-700 mt-1">
            Overdue:{' '}
            <span className="font-mono tabular-nums">
              {formatZar(financials.overdueReceivables)}
            </span>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs font-medium text-slate-500 mb-1.5">Operating Expenses</div>
          <div className="font-mono text-xl font-bold text-[#0B1F3A] tabular-nums">
            {formatZar(financials.totalExpenses)}
          </div>
          <div className="text-xs text-slate-500 mt-1">Recorded &amp; reimbursed</div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs font-medium text-slate-500 mb-1.5">Net Cash Profit</div>
          <div
            className={`font-mono text-xl font-bold tabular-nums ${
              financials.netProfit >= 0 ? 'text-teal-700' : 'text-red-700'
            }`}
          >
            {formatZar(financials.netProfit)}
          </div>
          <div className="text-xs text-slate-500 mt-1">Collected revenue less expenses</div>
        </div>
      </section>

      {/* VAT Summary & Expense Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="pb-3 border-b border-slate-100">
            <h2 className="font-display font-bold text-base text-[#0B1F3A]">
              VAT Position Estimate
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {activeBusiness?.vatRegistered
                ? `VAT / Tax ID: ${activeBusiness.vatNumber || 'Registered'}`
                : 'Workspace marked as not VAT registered (reference calculation only)'}
            </p>
          </div>

          {!canViewVatReports && (
            <EntitlementBanner
              title="Standard VAT reports included on Starter"
              description={`Your estimates remain visible on ${effectivePlan.name}. Upgrade for full VAT & tax summary reports and print-ready layouts.`}
              ctaLabel="Upgrade"
              onNavigate={onNavigate}
            />
          )}

          <div className="space-y-3 text-sm">
            <div className="flex justify-between text-xs text-slate-500">
              <span>Standard-Rated Sales (15% excl. VAT)</span>
              <span className="font-mono tabular-nums">
                {formatZar(financials.standardRatedSales)}
              </span>
            </div>
            <div className="flex justify-between text-xs text-slate-500 pb-2 border-b border-slate-100">
              <span>Zero-Rated / Exempt Sales (0%)</span>
              <span className="font-mono tabular-nums">
                {formatZar(financials.zeroRatedSales)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-600">Output VAT (Issued Invoices)</span>
              <span className="font-mono font-medium text-[#0B1F3A] tabular-nums">
                {formatZar(financials.outputVat)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-600">Input VAT (Claimable Expenses)</span>
              <span className="font-mono font-medium text-teal-700 tabular-nums">
                - {formatZar(financials.inputVat)}
              </span>
            </div>
            <div className="pt-3 border-t border-slate-200 flex justify-between font-bold text-[#0B1F3A]">
              <span>
                {financials.netVatPosition >= 0 ? 'Net VAT Payable' : 'Net VAT Refundable'}
              </span>
              <span className="font-mono tabular-nums">
                {formatZar(Math.abs(financials.netVatPosition))}
              </span>
            </div>
          </div>

          <div className="pt-3 border-t border-slate-100 text-xs text-slate-500 flex justify-between">
            <span>Active Customers: {customers.filter((c) => c.status === 'active').length}</span>
            <span>
              Open Quotations:{' '}
              {quotations.filter((q) => q.status === 'sent' || q.status === 'accepted').length}
            </span>
          </div>
        </section>

        <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200">
            <h2 className="font-display font-bold text-base text-[#0B1F3A]">
              Expenses by Category
            </h2>
          </div>

          {financials.categoryBreakdown.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              No active expenses recorded in this period.
            </div>
          ) : (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-600">
                  <th className="py-3 px-6">Category</th>
                  <th className="py-3 px-6 text-right">Share</th>
                  <th className="py-3 px-6 text-right">Total (ZAR)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {financials.categoryBreakdown.map(([category, amount]) => {
                  const pct =
                    financials.totalExpenses > 0
                      ? ((amount / financials.totalExpenses) * 100).toFixed(1)
                      : '0.0';
                  return (
                    <tr key={category}>
                      <td className="py-3 px-6 text-slate-800">{category}</td>
                      <td className="py-3 px-6 text-right font-mono text-xs text-slate-500 tabular-nums">
                        {pct}%
                      </td>
                      <td className="py-3 px-6 text-right font-mono font-medium text-[#0B1F3A] tabular-nums">
                        {formatZar(amount)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </section>
      </div>

      {gatedNotice && (
        <EntitlementModal
          title={gatedNotice.title}
          description={gatedNotice.description}
          currentPlanLabel={effectivePlan.name}
          recommendedPlanLabel={effectiveTier === 'free_trial' ? 'Starter' : 'Growth'}
          onClose={() => setGatedNotice(null)}
          onNavigate={onNavigate}
        />
      )}
    </div>
  );
}
