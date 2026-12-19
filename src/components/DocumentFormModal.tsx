import React, { useMemo, useState } from 'react';
import { Plus, Trash2, X } from 'lucide-react';
import type { DocumentDraftInput } from '../context/BusinessDataContext';
import { formatZar } from '../data/demoDashboard';
import {
  addDaysIsoDate,
  calculateDocumentTotals,
  todayIsoDate,
  validateLineItems,
} from '../lib/validation';
import type { Customer, Invoice, LineItem, Product, Quotation } from '../types/kenvora';

interface DocumentFormModalProps {
  kind: 'quotation' | 'invoice';
  defaultNumber: string;
  initialDoc?: Quotation | Invoice;
  customers: Customer[];
  products: Product[];
  vatRegistered: boolean;
  onClose: () => void;
  onSubmit: (
    draft: DocumentDraftInput,
    initialStatus: 'draft' | 'sent'
  ) => Promise<void>;
}

export function DocumentFormModal({
  kind,
  defaultNumber,
  initialDoc,
  customers,
  products,
  vatRegistered,
  onClose,
  onSubmit,
}: DocumentFormModalProps) {
  const isEditing = Boolean(initialDoc);
  const activeCustomers = useMemo(
    () =>
      customers.filter(
        (c) => c.status === 'active' || (initialDoc && c.customerId === initialDoc.customerId)
      ),
    [customers, initialDoc]
  );
  const activeProducts = useMemo(
    () => products.filter((p) => p.status === 'active'),
    [products]
  );

  const initialDate = todayIsoDate();
  const [docNumber, setDocNumber] = useState(() => {
    if (!initialDoc) return defaultNumber;
    return kind === 'quotation'
      ? (initialDoc as Quotation).quoteNumber
      : (initialDoc as Invoice).invoiceNumber;
  });
  const [customerId, setCustomerId] = useState(
    initialDoc?.customerId || activeCustomers[0]?.customerId || ''
  );
  const [issueDate, setIssueDate] = useState(initialDoc?.issueDate || initialDate);
  const [expiryOrDueDate, setExpiryOrDueDate] = useState(() => {
    if (!initialDoc) return addDaysIsoDate(initialDate, kind === 'quotation' ? 30 : 14);
    return kind === 'quotation'
      ? (initialDoc as Quotation).validUntil
      : (initialDoc as Invoice).dueDate;
  });
  const [items, setItems] = useState<LineItem[]>(() =>
    initialDoc && initialDoc.items.length > 0
      ? initialDoc.items.map((l) => ({ ...l }))
      : [
          {
            description: '',
            quantity: 1,
            unitPriceZar: 0,
            vatRate: vatRegistered ? 15 : 0,
          },
        ]
  );
  const [notes, setNotes] = useState(initialDoc?.notes || '');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const totals = useMemo(() => calculateDocumentTotals(items), [items]);

  const handleAddLine = () => {
    if (items.length >= 50) return;
    setItems((prev) => [
      ...prev,
      {
        description: '',
        quantity: 1,
        unitPriceZar: 0,
        vatRate: vatRegistered ? 15 : 0,
      },
    ]);
  };

  const handleRemoveLine = (index: number) => {
    if (items.length <= 1) return;
    setItems((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSelectProduct = (index: number, productId: string) => {
    const selected = activeProducts.find((p) => p.productId === productId);
    if (!selected) return;
    setItems((prev) =>
      prev.map((line, i) =>
        i === index
          ? {
              ...line,
              description: selected.name,
              unitPriceZar: selected.unitPriceZar,
              vatRate: vatRegistered ? selected.vatRate : 0,
            }
          : line
      )
    );
  };

  const updateLine = <K extends keyof LineItem>(
    index: number,
    key: K,
    value: LineItem[K]
  ) => {
    setItems((prev) =>
      prev.map((line, i) => (i === index ? { ...line, [key]: value } : line))
    );
  };

  const handleFormSubmit = async (
    e: React.FormEvent,
    status: 'draft' | 'sent'
  ) => {
    e.preventDefault();
    setError(null);

    if (!docNumber.trim() || docNumber.trim().length < 2) {
      setError('Please enter a valid document number.');
      return;
    }

    const customer = activeCustomers.find((c) => c.customerId === customerId);
    if (!customer) {
      setError('Please select an active customer.');
      return;
    }

    const lineErr = validateLineItems(items);
    if (lineErr) {
      setError(lineErr);
      return;
    }

    setSubmitting(true);
    try {
      await onSubmit(
        {
          docNumber,
          customerId: customer.customerId,
          customerName: customer.name,
          issueDate,
          expiryOrDueDate,
          items,
          notes,
        },
        status
      );
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save document.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="doc-modal-title"
    >
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-3xl max-h-[92vh] overflow-y-auto">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between sticky top-0 bg-white z-10">
          <h2 id="doc-modal-title" className="font-display font-bold text-lg text-[#0B1F3A]">
            {isEditing
              ? kind === 'quotation'
                ? 'Edit Quotation'
                : 'Edit Tax Invoice'
              : kind === 'quotation'
                ? 'New Client Quotation'
                : 'New Tax Invoice'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 text-slate-500 hover:text-slate-800 rounded"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form className="p-6 space-y-6" noValidate>
          {error && (
            <div role="alert" className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label htmlFor="doc-num" className="block text-xs font-medium text-slate-700 mb-1">
                {kind === 'quotation' ? 'Quote number *' : 'Invoice number *'}
              </label>
              <input
                id="doc-num"
                type="text"
                maxLength={40}
                value={docNumber}
                onChange={(e) => setDocNumber(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>

            <div className="sm:col-span-2 lg:col-span-1">
              <label htmlFor="doc-customer" className="block text-xs font-medium text-slate-700 mb-1">
                Customer *
              </label>
              <select
                id="doc-customer"
                value={customerId}
                onChange={(e) => setCustomerId(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-teal-600"
              >
                {activeCustomers.map((c) => (
                  <option key={c.customerId} value={c.customerId}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="doc-issue" className="block text-xs font-medium text-slate-700 mb-1">
                Issue date *
              </label>
              <input
                id="doc-issue"
                type="date"
                value={issueDate}
                onChange={(e) => setIssueDate(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>

            <div>
              <label htmlFor="doc-expiry" className="block text-xs font-medium text-slate-700 mb-1">
                {kind === 'quotation' ? 'Valid until *' : 'Due date *'}
              </label>
              <input
                id="doc-expiry"
                type="date"
                value={expiryOrDueDate}
                onChange={(e) => setExpiryOrDueDate(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>
          </div>

          {/* Line Items */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-display font-semibold text-sm text-[#0B1F3A]">
                Line Items
              </h3>
              <button
                type="button"
                onClick={handleAddLine}
                className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 hover:text-teal-800"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Line</span>
              </button>
            </div>

            <div className="space-y-3">
              {items.map((line, index) => (
                <div
                  key={index}
                  className="p-3.5 rounded-lg border border-slate-200 bg-slate-50/70 space-y-3"
                >
                  {activeProducts.length > 0 && (
                    <div className="flex items-center gap-2">
                      <label className="text-[11px] text-slate-500 shrink-0">
                        Quick-fill from catalogue:
                      </label>
                      <select
                        defaultValue=""
                        onChange={(e) => {
                          if (e.target.value) handleSelectProduct(index, e.target.value);
                        }}
                        className="px-2.5 py-1 text-xs border border-slate-300 rounded bg-white focus:outline-none focus:ring-2 focus:ring-teal-600"
                      >
                        <option value="">Select saved item...</option>
                        {activeProducts.map((p) => (
                          <option key={p.productId} value={p.productId}>
                            {p.name} ({formatZar(p.unitPriceZar)})
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
                    <div className="sm:col-span-5">
                      <label className="block text-[11px] font-medium text-slate-600 mb-1">
                        Description *
                      </label>
                      <input
                        type="text"
                        maxLength={160}
                        value={line.description}
                        onChange={(e) => updateLine(index, 'description', e.target.value)}
                        placeholder="Service or product description"
                        className="w-full px-3 py-1.5 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-teal-600"
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <label className="block text-[11px] font-medium text-slate-600 mb-1">
                        Qty *
                      </label>
                      <input
                        type="number"
                        step="0.01"
                        min="0.01"
                        value={line.quantity}
                        onChange={(e) =>
                          updateLine(index, 'quantity', Number(e.target.value) || 0)
                        }
                        className="w-full px-3 py-1.5 text-sm border border-slate-300 rounded-lg bg-white font-mono focus:outline-none focus:ring-2 focus:ring-teal-600"
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <label className="block text-[11px] font-medium text-slate-600 mb-1">
                        Unit Price (R)
                      </label>
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        value={line.unitPriceZar}
                        onChange={(e) =>
                          updateLine(index, 'unitPriceZar', Number(e.target.value) || 0)
                        }
                        className="w-full px-3 py-1.5 text-sm border border-slate-300 rounded-lg bg-white font-mono focus:outline-none focus:ring-2 focus:ring-teal-600"
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <label className="block text-[11px] font-medium text-slate-600 mb-1">
                        VAT
                      </label>
                      <select
                        value={line.vatRate}
                        onChange={(e) =>
                          updateLine(
                            index,
                            'vatRate',
                            Number(e.target.value) === 0 ? 0 : 15
                          )
                        }
                        className="w-full px-2.5 py-1.5 text-sm border border-slate-300 rounded-lg bg-white font-mono focus:outline-none focus:ring-2 focus:ring-teal-600"
                      >
                        <option value={15}>15%</option>
                        <option value={0}>0%</option>
                      </select>
                    </div>

                    <div className="sm:col-span-1 flex justify-end">
                      <button
                        type="button"
                        disabled={items.length <= 1}
                        onClick={() => handleRemoveLine(index)}
                        aria-label={`Remove line ${index + 1}`}
                        className="p-2 text-slate-400 hover:text-red-600 disabled:opacity-30 rounded"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Notes & Totals */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-6 items-start pt-2 border-t border-slate-200">
            <div className="sm:col-span-7">
              <label htmlFor="doc-notes" className="block text-xs font-medium text-slate-700 mb-1">
                Payment terms / notes (optional)
              </label>
              <textarea
                id="doc-notes"
                rows={3}
                maxLength={500}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="e.g. EFT payable within 14 days. Quote reference required."
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>

            <div className="sm:col-span-5 bg-slate-50 border border-slate-200 rounded-lg p-4 space-y-2">
              <div className="flex justify-between text-xs text-slate-600">
                <span>Subtotal (excl. VAT)</span>
                <span className="font-mono tabular-nums">{formatZar(totals.subtotalZar)}</span>
              </div>
              <div className="flex justify-between text-xs text-slate-600">
                <span>VAT Total</span>
                <span className="font-mono tabular-nums">{formatZar(totals.vatTotalZar)}</span>
              </div>
              <div className="pt-2 border-t border-slate-200 flex justify-between text-sm font-bold text-[#0B1F3A]">
                <span>Total (ZAR)</span>
                <span className="font-mono tabular-nums">{formatZar(totals.totalZar)}</span>
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-200 flex flex-wrap items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-slate-700 border border-slate-300 rounded-lg hover:bg-slate-50"
            >
              Cancel
            </button>
            {isEditing ? (
              <button
                type="button"
                disabled={submitting}
                onClick={(e) => void handleFormSubmit(e, 'sent')}
                className="px-5 py-2 text-sm font-semibold text-white bg-[#0B1F3A] hover:bg-[#122E54] disabled:opacity-60 rounded-lg"
              >
                {submitting ? 'Saving...' : 'Save Changes'}
              </button>
            ) : (
              <>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={(e) => void handleFormSubmit(e, 'draft')}
                  className="px-4 py-2 text-sm font-semibold text-[#0B1F3A] border border-slate-300 rounded-lg hover:bg-slate-50 disabled:opacity-60"
                >
                  Save as Draft
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={(e) => void handleFormSubmit(e, 'sent')}
                  className="px-5 py-2 text-sm font-semibold text-white bg-[#0B1F3A] hover:bg-[#122E54] disabled:opacity-60 rounded-lg"
                >
                  {submitting
                    ? 'Saving...'
                    : kind === 'quotation'
                      ? 'Save & Issue Quote'
                      : 'Save & Issue Invoice'}
                </button>
              </>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}
