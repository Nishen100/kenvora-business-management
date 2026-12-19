import { Printer, X } from 'lucide-react';
import { formatZar } from '../data/demoDashboard';
import type { Business, Customer, Invoice, Quotation } from '../types/kenvora';

interface DocumentPreviewModalProps {
  kind: 'quotation' | 'invoice';
  docData: Quotation | Invoice;
  business: Business;
  customer?: Customer;
  onClose: () => void;
}

export function DocumentPreviewModal({
  kind,
  docData,
  business,
  customer,
  onClose,
}: DocumentPreviewModalProps) {
  const number =
    kind === 'quotation'
      ? (docData as Quotation).quoteNumber
      : (docData as Invoice).invoiceNumber;
  const secondaryDateLabel = kind === 'quotation' ? 'Valid Until' : 'Due Date';
  const secondaryDateValue =
    kind === 'quotation'
      ? (docData as Quotation).validUntil
      : (docData as Invoice).dueDate;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4 print:static print:bg-white print:p-0 print:block"
      role="dialog"
      aria-modal="true"
      aria-labelledby="preview-doc-title"
    >
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-3xl max-h-[92vh] overflow-y-auto print:max-w-none print:max-h-none print:overflow-visible print:border-0 print:rounded-none">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between print:hidden">
          <h2 id="preview-doc-title" className="font-display font-bold text-base text-[#0B1F3A]">
            {kind === 'quotation' ? 'Quotation Document' : 'Tax Invoice Document'} · {number}
          </h2>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#0B1F3A] border border-slate-300 rounded-lg hover:bg-slate-50"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print / PDF</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close preview"
              className="p-1.5 text-slate-500 hover:text-slate-800 rounded"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="p-8 space-y-8 text-sm text-slate-800">
          {/* Header */}
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-6 pb-6 border-b border-slate-200">
            <div>
              <div className="font-display font-bold text-xl text-[#0B1F3A]">
                {business.name}
              </div>
              <div className="text-xs text-slate-600 mt-1 space-y-0.5">
                {business.registrationNumber && (
                  <div>Reg No: {business.registrationNumber}</div>
                )}
                {business.vatRegistered && business.vatNumber && (
                  <div>VAT / Tax ID: {business.vatNumber}</div>
                )}
                <div>{business.email}</div>
                {business.phone && <div>{business.phone}</div>}
                {(business.address || business.city || business.province) && (
                  <div>
                    {[business.address, business.city, business.province]
                      .filter(Boolean)
                      .join(', ')}
                  </div>
                )}
              </div>
            </div>

            <div className="sm:text-right">
              <div className="text-xs font-semibold text-teal-700 uppercase tracking-wide">
                {kind === 'quotation'
                  ? 'Quotation'
                  : business.vatRegistered
                    ? 'Tax Invoice'
                    : 'Invoice'}
              </div>
              <div className="font-mono text-lg font-bold text-[#0B1F3A] mt-0.5">
                {number}
              </div>
              <div className="text-xs text-slate-600 mt-2 space-y-0.5 tabular-nums">
                <div>Issue Date: {docData.issueDate}</div>
                <div>
                  {secondaryDateLabel}: {secondaryDateValue}
                </div>
                <div className="capitalize font-medium text-[#0B1F3A]">
                  Status: {docData.status}
                </div>
              </div>
            </div>
          </div>

          {/* Bill To */}
          <div>
            <div className="text-xs font-semibold text-slate-500 mb-1">Prepared For</div>
            <div className="font-semibold text-[#0B1F3A]">{docData.customerName}</div>
            {customer && (
              <div className="text-xs text-slate-600 mt-0.5 space-y-0.5">
                {customer.contactPerson && <div>Attn: {customer.contactPerson}</div>}
                {customer.vatNumber && <div>VAT No: {customer.vatNumber}</div>}
                {customer.email && <div>{customer.email}</div>}
                {(customer.address || customer.city) && (
                  <div>
                    {[customer.address, customer.city, customer.province]
                      .filter(Boolean)
                      .join(', ')}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Line Items */}
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-300 text-xs font-semibold text-slate-600">
                <th className="py-2.5 pr-4">Description</th>
                <th className="py-2.5 px-3 text-right">Qty</th>
                <th className="py-2.5 px-3 text-right">Unit Price</th>
                <th className="py-2.5 px-3 text-right">VAT</th>
                <th className="py-2.5 pl-3 text-right">Line Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {docData.items.map((item, idx) => {
                const lineSub = item.quantity * item.unitPriceZar;
                const lineTot = lineSub * (1 + item.vatRate / 100);
                return (
                  <tr key={idx}>
                    <td className="py-3 pr-4 text-slate-800">{item.description}</td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums">
                      {item.quantity}
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums">
                      {formatZar(item.unitPriceZar)}
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums">
                      {item.vatRate}%
                    </td>
                    <td className="py-3 pl-3 text-right font-mono font-medium tabular-nums">
                      {formatZar(lineTot)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>

          {/* Totals */}
          <div className="flex justify-end">
            <div className="w-full max-w-xs space-y-2 pt-4 border-t border-slate-200">
              <div className="flex justify-between text-xs text-slate-600">
                <span>Subtotal (excl. VAT)</span>
                <span className="font-mono tabular-nums">{formatZar(docData.subtotalZar)}</span>
              </div>
              <div className="flex justify-between text-xs text-slate-600">
                <span>VAT</span>
                <span className="font-mono tabular-nums">{formatZar(docData.vatTotalZar)}</span>
              </div>
              <div className="flex justify-between text-base font-bold text-[#0B1F3A] pt-2 border-t border-slate-200">
                <span>Total (ZAR)</span>
                <span className="font-mono tabular-nums">{formatZar(docData.totalZar)}</span>
              </div>
              {kind === 'invoice' && (
                <>
                  <div className="flex justify-between text-xs text-teal-700 pt-1">
                    <span>Amount Paid</span>
                    <span className="font-mono tabular-nums">
                      {formatZar((docData as Invoice).amountPaidZar)}
                    </span>
                  </div>
                  <div className="flex justify-between text-xs font-semibold text-[#0B1F3A]">
                    <span>Balance Due</span>
                    <span className="font-mono tabular-nums">
                      {formatZar(
                        Math.max(0, docData.totalZar - (docData as Invoice).amountPaidZar)
                      )}
                    </span>
                  </div>
                </>
              )}
            </div>
          </div>

          {docData.notes && (
            <div className="pt-4 border-t border-slate-200 text-xs text-slate-600">
              <div className="font-semibold text-slate-700 mb-1">Notes &amp; Terms</div>
              <p className="whitespace-pre-line">{docData.notes}</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
