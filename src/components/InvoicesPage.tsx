import React, { useMemo, useState } from 'react';
import { Banknote, Edit3, Eye, FileText, Lock, Plus, Search, X } from 'lucide-react';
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
import type { AppRoute, Invoice, InvoiceStatus } from '../types/kenvora';
import { DocumentFormModal } from './DocumentFormModal';
import { DocumentPreviewModal } from './DocumentPreviewModal';
import { EntitlementBanner, EntitlementModal } from './EntitlementBanner';

interface InvoicesPageProps {
  onNavigate: (route: AppRoute) => void;
}

export function InvoicesPage({ onNavigate }: InvoicesPageProps) {
  const { activeBusiness } = useAuth();
  const {
    customers,
    products,
    invoices,
    loadingData,
    createInvoice,
    updateInvoice,
    updateInvoiceStatus,
    recordInvoicePayment,
  } = useBusinessData();

  const [statusFilter, setStatusFilter] = useState<'all' | InvoiceStatus>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [editingInvoice, setEditingInvoice] = useState<Invoice | null>(null);
  const [previewInvoice, setPreviewInvoice] = useState<Invoice | null>(null);

  const [paymentTarget, setPaymentTarget] = useState<Invoice | null>(null);
  const [paymentInput, setPaymentInput] = useState('');
  const [paymentError, setPaymentError] = useState<string | null>(null);
  const [savingPayment, setSavingPayment] = useState(false);
  const [limitModalOpen, setLimitModalOpen] = useState(false);

  const today = todayIsoDate();
  const currentMonthPrefix = today.slice(0, 7);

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

  const handleOpenCreateInvoice = () => {
    if (!canCreateInvoice) {
      setLimitModalOpen(true);
      return;
    }
    setCreateModalOpen(true);
  };

  const activeCustomers = useMemo(
    () => customers.filter((c) => c.status === 'active'),
    [customers]
  );

  const filteredInvoices = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return invoices.filter((inv) => {
      const matchesStatus = statusFilter === 'all' || inv.status === statusFilter;
      const matchesQuery =
        !q ||
        inv.invoiceNumber.toLowerCase().includes(q) ||
        inv.customerName.toLowerCase().includes(q);
      return matchesStatus && matchesQuery;
    });
  }, [invoices, statusFilter, searchQuery]);

  const defaultInvoiceNumber = useMemo(() => {
    const year = new Date().getFullYear();
    const seq = String(invoices.length + 1).padStart(3, '0');
    return `INV-${year}-${seq}`;
  }, [invoices.length]);

  const summary = useMemo(() => {
    let paid = 0;
    let outstanding = 0;
    for (const inv of invoices) {
      if (inv.status === 'cancelled') continue;
      if (inv.status === 'paid') {
        paid += inv.totalZar;
      } else {
        paid += Math.min(inv.totalZar, inv.amountPaidZar);
        if (inv.status === 'sent' || inv.status === 'overdue') {
          outstanding += Math.max(0, inv.totalZar - inv.amountPaidZar);
        }
      }
    }
    return { paid, outstanding };
  }, [invoices]);

  const openPaymentModal = (inv: Invoice) => {
    const remaining = Math.max(0, Math.round((inv.totalZar - inv.amountPaidZar) * 100) / 100);
    setPaymentTarget(inv);
    setPaymentInput(String(remaining > 0 ? remaining.toFixed(2) : inv.totalZar.toFixed(2)));
    setPaymentError(null);
  };

  const handleRecordPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!paymentTarget) return;
    setPaymentError(null);

    const parsedAdd = Number(paymentInput);
    if (!Number.isFinite(parsedAdd) || parsedAdd <= 0) {
      setPaymentError('Enter a valid payment amount greater than R 0.00.');
      return;
    }

    const nextTotalPaid = Math.min(
      paymentTarget.totalZar,
      Math.round((paymentTarget.amountPaidZar + parsedAdd) * 100) / 100
    );

    setSavingPayment(true);
    try {
      await recordInvoicePayment(paymentTarget.invoiceId, nextTotalPaid);
      setPaymentTarget(null);
    } catch (err) {
      setPaymentError(err instanceof Error ? err.message : 'Unable to record payment.');
    } finally {
      setSavingPayment(false);
    }
  };

  return (
    <>
      <div className={previewInvoice ? 'space-y-6 print:hidden' : 'space-y-6'}>
        {!canCreateInvoice && (
          <EntitlementBanner
            title={`Monthly invoice limit reached on ${effectivePlan.name}`}
            description={`You have issued ${monthlyInvoiceCount} of ${formatLimit(invoiceLimit)} invoices this month. Existing invoices remain visible, editable, and payable—upgrade to issue more invoices.`}
            ctaLabel="View Plans"
            onNavigate={onNavigate}
          />
        )}

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <p className="text-xs font-medium text-slate-500">
            Collected:{' '}
            <span className="font-mono text-teal-700 tabular-nums">{formatZar(summary.paid)}</span>
            <span aria-hidden="true"> · </span>
            Outstanding:{' '}
            <span className="font-mono text-[#0B1F3A] tabular-nums">
              {formatZar(summary.outstanding)}
            </span>
            <span aria-hidden="true"> · </span>
            This month:{' '}
            <span className="font-mono text-[#0B1F3A] tabular-nums">
              {monthlyInvoiceCount} / {formatLimit(invoiceLimit)}
            </span>
          </p>

          {activeCustomers.length > 0 ? (
            <button
              type="button"
              onClick={handleOpenCreateInvoice}
              className={`inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                canCreateInvoice
                  ? 'text-white bg-teal-600 hover:bg-teal-700'
                  : 'text-[#0B1F3A] bg-white border border-slate-300 hover:bg-slate-50'
              }`}
            >
              {canCreateInvoice ? <Plus className="w-4 h-4" /> : <Lock className="w-4 h-4" />}
              <span>Create Invoice</span>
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

        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="p-4 sm:p-5 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg self-start">
              {(['all', 'draft', 'sent', 'paid', 'overdue', 'cancelled'] as const).map((tab) => (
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
              ))}
            </div>

            <div className="relative w-full lg:w-72">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search invoice # or customer..."
                aria-label="Search invoices"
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
          ) : filteredInvoices.length === 0 ? (
            <div className="p-12 text-center">
              <div className="w-11 h-11 rounded-lg bg-slate-100 text-[#0B1F3A] flex items-center justify-center mx-auto mb-3">
                <FileText className="w-5 h-5" />
              </div>
              <h2 className="font-display font-semibold text-base text-[#0B1F3A] mb-1">
                {invoices.length === 0 ? 'No invoices issued yet' : 'No matching invoices'}
              </h2>
              <p className="text-sm text-slate-500 max-w-md mx-auto mb-5">
                {activeCustomers.length === 0
                  ? 'Add a customer first, or convert an accepted quotation directly into an invoice.'
                  : 'Issue ZAR invoices, record deposits or full payments, and print tax invoices.'}
              </p>
              <button
                type="button"
                onClick={() =>
                  activeCustomers.length === 0
                    ? onNavigate('/customers')
                    : handleOpenCreateInvoice()
                }
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-[#0B1F3A] hover:bg-[#122E54] rounded-lg"
              >
                <Plus className="w-4 h-4" />
                <span>
                  {activeCustomers.length === 0 ? 'Go to Customers' : 'Create First Invoice'}
                </span>
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-600">
                    <th className="py-3 px-5">Invoice #</th>
                    <th className="py-3 px-5">Customer</th>
                    <th className="py-3 px-5">Issue / Due Date</th>
                    <th className="py-3 px-5">Status</th>
                    <th className="py-3 px-5 text-right">Total (ZAR)</th>
                    <th className="py-3 px-5 text-right">Balance Due</th>
                    <th className="py-3 px-5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {filteredInvoices.map((inv) => {
                    const balanceDue =
                      inv.status === 'paid' || inv.status === 'cancelled'
                        ? 0
                        : Math.max(0, inv.totalZar - inv.amountPaidZar);
                    const isPastDue =
                      inv.status === 'sent' && inv.dueDate < today && balanceDue > 0;

                    return (
                      <tr key={inv.invoiceId} className="hover:bg-slate-50/70 transition-colors">
                        <td className="py-3.5 px-5 font-mono text-xs font-semibold text-[#0B1F3A] whitespace-nowrap">
                          {inv.invoiceNumber}
                        </td>
                        <td className="py-3.5 px-5 text-slate-800">{inv.customerName}</td>
                        <td className="py-3.5 px-5 font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap">
                          <span>
                            {inv.issueDate} → {inv.dueDate}
                          </span>
                          {isPastDue && (
                            <span className="ml-2 text-[11px] font-sans font-semibold text-red-700">
                              (Past due)
                            </span>
                          )}
                        </td>
                        <td className="py-3.5 px-5 text-xs font-medium capitalize">
                          <span
                            className={
                              inv.status === 'paid'
                                ? 'text-teal-700'
                                : inv.status === 'overdue'
                                  ? 'text-red-700'
                                  : inv.status === 'sent'
                                    ? 'text-amber-700'
                                    : 'text-slate-600'
                            }
                          >
                            {inv.status}
                          </span>
                        </td>
                        <td className="py-3.5 px-5 text-right font-mono font-medium text-[#0B1F3A] tabular-nums whitespace-nowrap">
                          {formatZar(inv.totalZar)}
                        </td>
                        <td className="py-3.5 px-5 text-right font-mono text-xs tabular-nums whitespace-nowrap">
                          <span
                            className={
                              balanceDue > 0 ? 'font-semibold text-[#0B1F3A]' : 'text-slate-400'
                            }
                          >
                            {formatZar(balanceDue)}
                          </span>
                        </td>
                        <td className="py-3.5 px-5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => setPreviewInvoice(inv)}
                              aria-label={`Preview ${inv.invoiceNumber}`}
                              className="p-1.5 text-slate-600 hover:text-[#0B1F3A] rounded border border-slate-200 hover:bg-slate-50"
                            >
                              <Eye className="w-3.5 h-3.5" />
                            </button>

                            {inv.status !== 'cancelled' && (
                              <button
                                type="button"
                                onClick={() => setEditingInvoice(inv)}
                                aria-label={`Edit ${inv.invoiceNumber}`}
                                className="p-1.5 text-slate-600 hover:text-[#0B1F3A] rounded border border-slate-200 hover:bg-slate-50"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                              </button>
                            )}

                            {inv.status !== 'cancelled' && (
                              <select
                                aria-label={`Change status for ${inv.invoiceNumber}`}
                                value={inv.status}
                                onChange={(e) =>
                                  void updateInvoiceStatus(
                                    inv.invoiceId,
                                    e.target.value as InvoiceStatus
                                  )
                                }
                                className="px-2 py-1 text-xs border border-slate-200 rounded bg-white text-slate-700"
                              >
                                <option value="draft">Draft</option>
                                <option value="sent">Sent</option>
                                <option value="paid">Paid</option>
                                <option value="overdue">Overdue</option>
                                <option value="cancelled">Cancelled</option>
                              </select>
                            )}

                            {inv.status !== 'paid' && inv.status !== 'cancelled' && (
                              <button
                                type="button"
                                onClick={() => openPaymentModal(inv)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-teal-700 border border-teal-200 hover:bg-teal-50 rounded transition-colors"
                              >
                                <Banknote className="w-3.5 h-3.5" />
                                <span>Record Payment</span>
                              </button>
                            )}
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
      </div>

      {(createModalOpen || editingInvoice) && activeBusiness && (
        <DocumentFormModal
          kind="invoice"
          defaultNumber={defaultInvoiceNumber}
          initialDoc={editingInvoice || undefined}
          customers={customers}
          products={products}
          vatRegistered={activeBusiness.vatRegistered}
          onClose={() => {
            setCreateModalOpen(false);
            setEditingInvoice(null);
          }}
          onSubmit={async (draft, initialStatus) => {
            if (editingInvoice) {
              await updateInvoice(editingInvoice.invoiceId, draft);
            } else {
              if (!canCreateInvoice) {
                setCreateModalOpen(false);
                setLimitModalOpen(true);
                return;
              }
              await createInvoice(draft, initialStatus);
            }
          }}
        />
      )}

      {previewInvoice && activeBusiness && (
        <DocumentPreviewModal
          kind="invoice"
          docData={previewInvoice}
          business={activeBusiness}
          customer={customers.find((c) => c.customerId === previewInvoice.customerId)}
          onClose={() => setPreviewInvoice(null)}
        />
      )}

      {paymentTarget && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="payment-modal-title"
        >
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-md overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h2 id="payment-modal-title" className="font-display font-bold text-base text-[#0B1F3A]">
                Record Payment · {paymentTarget.invoiceNumber}
              </h2>
              <button
                type="button"
                onClick={() => setPaymentTarget(null)}
                aria-label="Close payment modal"
                className="p-1.5 text-slate-500 hover:text-slate-800 rounded"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleRecordPayment} className="p-6 space-y-4">
              {paymentError && (
                <div role="alert" className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">
                  {paymentError}
                </div>
              )}

              <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5 space-y-1.5 text-xs">
                <div className="flex justify-between text-slate-600">
                  <span>Customer</span>
                  <span className="font-medium text-[#0B1F3A]">{paymentTarget.customerName}</span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>Invoice Total</span>
                  <span className="font-mono tabular-nums">{formatZar(paymentTarget.totalZar)}</span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>Already Paid</span>
                  <span className="font-mono tabular-nums text-teal-700">
                    {formatZar(paymentTarget.amountPaidZar)}
                  </span>
                </div>
                <div className="flex justify-between font-semibold text-[#0B1F3A] pt-1.5 border-t border-slate-200">
                  <span>Remaining Balance</span>
                  <span className="font-mono tabular-nums">
                    {formatZar(Math.max(0, paymentTarget.totalZar - paymentTarget.amountPaidZar))}
                  </span>
                </div>
              </div>

              <div>
                <label htmlFor="pay-amount" className="block text-xs font-medium text-slate-700 mb-1">
                  Payment Received (ZAR)
                </label>
                <input
                  id="pay-amount"
                  type="number"
                  step="0.01"
                  min="0.01"
                  required
                  value={paymentInput}
                  onChange={(e) => setPaymentInput(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
                <div className="mt-2 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const remaining = Math.max(0, paymentTarget.totalZar - paymentTarget.amountPaidZar);
                      setPaymentInput((remaining * 0.5).toFixed(2));
                    }}
                    className="px-2.5 py-1 text-[11px] font-medium text-[#0B1F3A] border border-slate-300 rounded hover:bg-slate-50"
                  >
                    50% Deposit
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const remaining = Math.max(0, paymentTarget.totalZar - paymentTarget.amountPaidZar);
                      setPaymentInput(remaining.toFixed(2));
                    }}
                    className="px-2.5 py-1 text-[11px] font-medium text-teal-700 border border-teal-200 rounded hover:bg-teal-50"
                  >
                    Full Remaining Balance
                  </button>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-200 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setPaymentTarget(null)}
                  className="px-4 py-2 text-sm font-medium text-slate-700 border border-slate-300 rounded-lg hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingPayment}
                  className="px-5 py-2 text-sm font-semibold text-white bg-teal-600 hover:bg-teal-700 disabled:opacity-60 rounded-lg"
                >
                  {savingPayment ? 'Saving...' : 'Confirm Payment'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {limitModalOpen && (
        <EntitlementModal
          title="Monthly invoice limit reached"
          description={`You have reached the ${formatLimit(invoiceLimit)} invoices/month limit on ${effectivePlan.name}. Compare Starter or Growth to issue more invoices this month.`}
          currentPlanLabel={effectivePlan.name}
          recommendedPlanLabel={effectiveTier === 'free_trial' ? 'Starter' : 'Growth'}
          onClose={() => setLimitModalOpen(false)}
          onNavigate={onNavigate}
        />
      )}
    </>
  );
}
