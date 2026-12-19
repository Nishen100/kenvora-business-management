import { useMemo, useState } from 'react';
import { ArrowRightLeft, Edit3, Eye, FileCheck, Plus, Search } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useBusinessData } from '../context/BusinessDataContext';
import { formatZar } from '../data/demoDashboard';
import {
  formatLimit,
  getLimitForTier,
  getPlanForTier,
  isWithinLimit,
  resolveEffectiveTier,
} from '../lib/entitlements';
import { todayIsoDate } from '../lib/validation';
import type { AppRoute, Quotation, QuotationStatus } from '../types/kenvora';
import { DocumentFormModal } from './DocumentFormModal';
import { DocumentPreviewModal } from './DocumentPreviewModal';
import { EntitlementModal } from './EntitlementBanner';

interface QuotationsPageProps {
  onNavigate: (route: AppRoute) => void;
}

export function QuotationsPage({ onNavigate }: QuotationsPageProps) {
  const { activeBusiness } = useAuth();
  const {
    customers,
    products,
    quotations,
    invoices,
    loadingData,
    createQuotation,
    updateQuotation,
    updateQuotationStatus,
    convertQuotationToInvoice,
  } = useBusinessData();

  const [statusFilter, setStatusFilter] = useState<'all' | QuotationStatus>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [editingQuote, setEditingQuote] = useState<Quotation | null>(null);
  const [previewQuote, setPreviewQuote] = useState<Quotation | null>(null);
  const [actionMessage, setActionMessage] = useState<string | null>(null);
  const [convertingId, setConvertingId] = useState<string | null>(null);
  const [limitModalOpen, setLimitModalOpen] = useState(false);

  const currentMonthPrefix = todayIsoDate().slice(0, 7);
  const monthlyInvoiceCount = useMemo(
    () =>
      invoices.filter(
        (inv) => inv.status !== 'cancelled' && inv.issueDate.startsWith(currentMonthPrefix)
      ).length,
    [invoices, currentMonthPrefix]
  );

  const tier = activeBusiness?.subscriptionTier || 'free_trial';
  const status = activeBusiness?.subscriptionStatus || 'trial';
  const effectiveTier = resolveEffectiveTier(tier, status);
  const effectivePlan = getPlanForTier(effectiveTier);
  const invoiceLimit = getLimitForTier(tier, 'maxInvoicesPerMonth', status);
  const canCreateInvoice = isWithinLimit(
    tier,
    'maxInvoicesPerMonth',
    monthlyInvoiceCount,
    status
  );

  const activeCustomers = useMemo(
    () => customers.filter((c) => c.status === 'active'),
    [customers]
  );

  const filteredQuotations = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return quotations.filter((qt) => {
      const matchesStatus = statusFilter === 'all' || qt.status === statusFilter;
      const matchesQuery =
        !q ||
        qt.quoteNumber.toLowerCase().includes(q) ||
        qt.customerName.toLowerCase().includes(q);
      return matchesStatus && matchesQuery;
    });
  }, [quotations, statusFilter, searchQuery]);

  const defaultQuoteNumber = useMemo(() => {
    const year = new Date().getFullYear();
    const seq = String(quotations.length + 1).padStart(3, '0');
    return `QT-${year}-${seq}`;
  }, [quotations.length]);

  const handleConvert = async (quotation: Quotation) => {
    if (!canCreateInvoice) {
      setLimitModalOpen(true);
      return;
    }
    setActionMessage(null);
    setConvertingId(quotation.quotationId);
    try {
      const invoice = await convertQuotationToInvoice(quotation);
      setActionMessage(
        `Quotation ${quotation.quoteNumber} converted to Invoice ${invoice.invoiceNumber}.`
      );
    } catch (err) {
      setActionMessage(
        err instanceof Error ? err.message : 'Unable to convert quotation to invoice.'
      );
    } finally {
      setConvertingId(null);
    }
  };

  return (
    <>
      <div className={previewQuote ? 'space-y-6 print:hidden' : 'space-y-6'}>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <p className="text-xs font-medium text-slate-500">
          Total quotations:{' '}
          <span className="font-mono text-[#0B1F3A] tabular-nums">{quotations.length}</span>
          <span aria-hidden="true"> · </span>
          Accepted:{' '}
          <span className="font-mono text-teal-700 tabular-nums">
            {quotations.filter((q) => q.status === 'accepted').length}
          </span>
        </p>

        {activeCustomers.length > 0 ? (
          <button
            type="button"
            onClick={() => setCreateModalOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-teal-600 hover:bg-teal-700 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>Create Quotation</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={() => onNavigate('/customers')}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-[#0B1F3A] hover:bg-[#122E54] rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>Add Customer First</span>
          </button>
        )}
      </div>

      {actionMessage && (
        <div
          role="status"
          className="p-3.5 rounded-lg border border-teal-200 bg-teal-50 text-xs sm:text-sm text-teal-900 flex items-center justify-between gap-3"
        >
          <span>{actionMessage}</span>
          <button
            type="button"
            onClick={() => onNavigate('/invoices')}
            className="font-semibold underline whitespace-nowrap shrink-0"
          >
            View Invoices
          </button>
        </div>
      )}

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg self-start">
            {(['all', 'draft', 'sent', 'accepted', 'declined', 'converted'] as const).map(
              (tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setStatusFilter(tab)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md capitalize transition-colors whitespace-nowrap shrink-0 ${
                    statusFilter === tab
                      ? 'bg-white text-[#0B1F3A] shadow-sm'
                      : 'text-slate-600 hover:text-[#0B1F3A]'
                  }`}
                >
                  {tab}
                </button>
              )
            )}
          </div>

          <div className="relative w-full lg:w-72">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search quote # or customer..."
              aria-label="Search quotations"
              className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </div>
        </div>

        {loadingData ? (
          <div className="p-8 space-y-3">
            {[1, 2, 3].map((row) => (
              <div key={row} className="h-10 bg-slate-100 rounded animate-pulse" />
            ))}
          </div>
        ) : filteredQuotations.length === 0 ? (
          <div className="p-12 text-center">
            <div className="w-11 h-11 rounded-lg bg-slate-100 text-[#0B1F3A] flex items-center justify-center mx-auto mb-3">
              <FileCheck className="w-5 h-5" />
            </div>
            <h2 className="font-display font-semibold text-base text-[#0B1F3A] mb-1">
              {quotations.length === 0 ? 'No quotations created yet' : 'No matching quotations'}
            </h2>
            <p className="text-sm text-slate-500 max-w-md mx-auto mb-5">
              {activeCustomers.length === 0
                ? 'Add a customer first so you can prepare ZAR quotations and convert accepted quotes into invoices.'
                : 'Create formal client quotes with automatic VAT calculations and one-click invoice conversion.'}
            </p>
            <button
              type="button"
              onClick={() =>
                activeCustomers.length === 0
                  ? onNavigate('/customers')
                  : setCreateModalOpen(true)
              }
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-[#0B1F3A] hover:bg-[#122E54] rounded-lg"
            >
              <Plus className="w-4 h-4" />
              <span>
                {activeCustomers.length === 0 ? 'Go to Customers' : 'Create First Quotation'}
              </span>
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-600">
                  <th className="py-3 px-5">Quote #</th>
                  <th className="py-3 px-5">Customer</th>
                  <th className="py-3 px-5">Issue / Valid Until</th>
                  <th className="py-3 px-5">Status</th>
                  <th className="py-3 px-5 text-right">Total (ZAR)</th>
                  <th className="py-3 px-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredQuotations.map((qt) => (
                  <tr key={qt.quotationId} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3.5 px-5 font-mono text-xs font-semibold text-[#0B1F3A] whitespace-nowrap">
                      {qt.quoteNumber}
                    </td>
                    <td className="py-3.5 px-5 text-slate-800">{qt.customerName}</td>
                    <td className="py-3.5 px-5 font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap">
                      {qt.issueDate} → {qt.validUntil}
                    </td>
                    <td className="py-3.5 px-5 text-xs font-medium capitalize">
                      <span
                        className={
                          qt.status === 'accepted' || qt.status === 'converted'
                            ? 'text-teal-700'
                            : qt.status === 'declined'
                              ? 'text-red-700'
                              : qt.status === 'sent'
                                ? 'text-amber-700'
                                : 'text-slate-600'
                        }
                      >
                        {qt.status}
                      </span>
                    </td>
                    <td className="py-3.5 px-5 text-right font-mono font-medium text-[#0B1F3A] tabular-nums whitespace-nowrap">
                      {formatZar(qt.totalZar)}
                    </td>
                    <td className="py-3.5 px-5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setPreviewQuote(qt)}
                          aria-label={`Preview ${qt.quoteNumber}`}
                          className="p-1.5 text-slate-600 hover:text-[#0B1F3A] rounded border border-slate-200 hover:bg-slate-50"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>

                        {qt.status !== 'converted' && (
                          <button
                            type="button"
                            onClick={() => setEditingQuote(qt)}
                            aria-label={`Edit ${qt.quoteNumber}`}
                            className="p-1.5 text-slate-600 hover:text-[#0B1F3A] rounded border border-slate-200 hover:bg-slate-50"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                        )}

                        {qt.status !== 'converted' && (
                          <select
                            aria-label={`Change status for ${qt.quoteNumber}`}
                            value={qt.status}
                            onChange={(e) =>
                              void updateQuotationStatus(
                                qt.quotationId,
                                e.target.value as Exclude<QuotationStatus, 'converted'>
                              )
                            }
                            className="px-2 py-1 text-xs border border-slate-200 rounded bg-white text-slate-700"
                          >
                            <option value="draft">Draft</option>
                            <option value="sent">Sent</option>
                            <option value="accepted">Accepted</option>
                            <option value="declined">Declined</option>
                          </select>
                        )}

                        {qt.status !== 'converted' && qt.status !== 'declined' && (
                          <button
                            type="button"
                            disabled={convertingId === qt.quotationId}
                            onClick={() => void handleConvert(qt)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-teal-700 border border-teal-200 hover:bg-teal-50 rounded transition-colors disabled:opacity-50"
                          >
                            <ArrowRightLeft className="w-3 h-3" />
                            <span>
                              {convertingId === qt.quotationId ? 'Converting...' : 'To Invoice'}
                            </span>
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      </div>

      {(createModalOpen || editingQuote) && activeBusiness && (
        <DocumentFormModal
          kind="quotation"
          defaultNumber={defaultQuoteNumber}
          initialDoc={editingQuote || undefined}
          customers={customers}
          products={products}
          vatRegistered={activeBusiness.vatRegistered}
          onClose={() => {
            setCreateModalOpen(false);
            setEditingQuote(null);
          }}
          onSubmit={async (draft, initialStatus) => {
            if (editingQuote) {
              await updateQuotation(editingQuote.quotationId, draft);
            } else {
              await createQuotation(draft, initialStatus);
            }
          }}
        />
      )}

      {previewQuote && activeBusiness && (
        <DocumentPreviewModal
          kind="quotation"
          docData={previewQuote}
          business={activeBusiness}
          customer={customers.find((c) => c.customerId === previewQuote.customerId)}
          onClose={() => setPreviewQuote(null)}
        />
      )}

      {limitModalOpen && (
        <EntitlementModal
          title="Monthly invoice limit reached"
          description={`Converting this quotation creates a new invoice, and your workspace has reached ${monthlyInvoiceCount} of ${formatLimit(invoiceLimit)} invoices this month on ${effectivePlan.name}.`}
          currentPlanLabel={effectivePlan.name}
          recommendedPlanLabel={effectiveTier === 'free_trial' ? 'Starter' : 'Growth'}
          onClose={() => setLimitModalOpen(false)}
          onNavigate={onNavigate}
        />
      )}
    </>
  );
}
