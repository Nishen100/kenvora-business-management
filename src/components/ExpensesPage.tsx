import React, { useMemo, useState } from 'react';
import { Archive, Edit3, Plus, Receipt, Search, X } from 'lucide-react';
import { useBusinessData } from '../context/BusinessDataContext';
import { formatZar } from '../data/demoDashboard';
import { todayIsoDate, validateExpenseForm } from '../lib/validation';
import {
  EXPENSE_CATEGORIES,
  type Expense,
  type ExpenseCategory,
  type ExpenseFormInput,
} from '../types/kenvora';

function createEmptyExpenseForm(): ExpenseFormInput {
  return {
    expenseDate: todayIsoDate(),
    reference: '',
    supplier: '',
    category: 'Operations',
    amountZar: '',
    vatIncluded: true,
    notes: '',
    status: 'recorded',
  };
}

export function ExpensesPage() {
  const { expenses, loadingData, createExpense, updateExpense, archiveExpense } =
    useBusinessData();

  const [categoryFilter, setCategoryFilter] = useState<'all' | ExpenseCategory>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);
  const [form, setForm] = useState<ExpenseFormInput>(createEmptyExpenseForm);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const activeExpenses = useMemo(
    () => expenses.filter((e) => e.status !== 'archived'),
    [expenses]
  );

  const filteredExpenses = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return activeExpenses.filter((exp) => {
      const matchesCat = categoryFilter === 'all' || exp.category === categoryFilter;
      const matchesSearch =
        !q ||
        exp.supplier.toLowerCase().includes(q) ||
        exp.reference.toLowerCase().includes(q) ||
        exp.category.toLowerCase().includes(q);
      return matchesCat && matchesSearch;
    });
  }, [activeExpenses, categoryFilter, searchQuery]);

  const totals = useMemo(() => {
    let total = 0;
    let vatTotal = 0;
    for (const exp of activeExpenses) {
      total += exp.amountZar;
      vatTotal += exp.vatAmountZar;
    }
    return { total, vatTotal };
  }, [activeExpenses]);

  const openCreateModal = () => {
    setEditingExpense(null);
    setForm(createEmptyExpenseForm());
    setErrors({});
    setSubmitError(null);
    setModalOpen(true);
  };

  const openEditModal = (exp: Expense) => {
    setEditingExpense(exp);
    setForm({
      expenseDate: exp.expenseDate,
      reference: exp.reference,
      supplier: exp.supplier,
      category: exp.category,
      amountZar: String(exp.amountZar),
      vatIncluded: exp.vatIncluded,
      notes: exp.notes,
      status: exp.status === 'reimbursed' ? 'reimbursed' : 'recorded',
    });
    setErrors({});
    setSubmitError(null);
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);
    const validation = validateExpenseForm(form);
    if (Object.keys(validation).length > 0) {
      setErrors(validation);
      return;
    }

    setSubmitting(true);
    try {
      if (editingExpense) {
        await updateExpense(editingExpense.expenseId, form);
      } else {
        await createExpense(form);
      }
      setModalOpen(false);
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Unable to save expense.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <p className="text-xs font-medium text-slate-500">
          Total expenses:{' '}
          <span className="font-mono text-[#0B1F3A] tabular-nums">
            {formatZar(totals.total)}
          </span>
          <span aria-hidden="true"> · </span>
          Claimable input VAT:{' '}
          <span className="font-mono text-teal-700 tabular-nums">
            {formatZar(totals.vatTotal)}
          </span>
        </p>

        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-teal-600 hover:bg-teal-700 rounded-lg transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>Record Expense</span>
        </button>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <label htmlFor="exp-cat-filter" className="text-xs font-medium text-slate-600">
              Category:
            </label>
            <select
              id="exp-cat-filter"
              value={categoryFilter}
              onChange={(e) =>
                setCategoryFilter(e.target.value as 'all' | ExpenseCategory)
              }
              className="px-3 py-1.5 text-xs font-medium border border-slate-300 rounded-lg bg-white text-[#0B1F3A] focus:outline-none focus:ring-2 focus:ring-teal-600"
            >
              <option value="all">All Categories</option>
              {EXPENSE_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div className="relative w-full md:w-72">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search supplier, ref..."
              aria-label="Search expenses"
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
        ) : filteredExpenses.length === 0 ? (
          <div className="p-12 text-center">
            <div className="w-11 h-11 rounded-lg bg-slate-100 text-[#0B1F3A] flex items-center justify-center mx-auto mb-3">
              <Receipt className="w-5 h-5" />
            </div>
            <h2 className="font-display font-semibold text-base text-[#0B1F3A] mb-1">
              {activeExpenses.length === 0 ? 'No expenses recorded yet' : 'No matching expenses'}
            </h2>
            <p className="text-sm text-slate-500 max-w-md mx-auto mb-5">
              Track supplier invoices, fuel, utilities, and operating costs in ZAR with automatic 15% input VAT calculation.
            </p>
            {activeExpenses.length === 0 && (
              <button
                type="button"
                onClick={openCreateModal}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-[#0B1F3A] hover:bg-[#122E54] rounded-lg"
              >
                <Plus className="w-4 h-4" />
                <span>Record First Expense</span>
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-600">
                  <th className="py-3 px-5">Date</th>
                  <th className="py-3 px-5">Reference</th>
                  <th className="py-3 px-5">Supplier</th>
                  <th className="py-3 px-5">Category</th>
                  <th className="py-3 px-5 text-right">Input VAT</th>
                  <th className="py-3 px-5 text-right">Amount (ZAR)</th>
                  <th className="py-3 px-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredExpenses.map((exp) => (
                  <tr key={exp.expenseId} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3.5 px-5 font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap">
                      {exp.expenseDate}
                    </td>
                    <td className="py-3.5 px-5 font-mono text-xs font-medium text-[#0B1F3A] whitespace-nowrap">
                      {exp.reference}
                    </td>
                    <td className="py-3.5 px-5 text-slate-800">{exp.supplier}</td>
                    <td className="py-3.5 px-5 text-xs text-slate-600">{exp.category}</td>
                    <td className="py-3.5 px-5 text-right font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap">
                      {exp.vatIncluded ? formatZar(exp.vatAmountZar) : '—'}
                    </td>
                    <td className="py-3.5 px-5 text-right font-mono font-medium text-[#0B1F3A] tabular-nums whitespace-nowrap">
                      {formatZar(exp.amountZar)}
                    </td>
                    <td className="py-3.5 px-5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => openEditModal(exp)}
                          aria-label={`Edit ${exp.reference}`}
                          className="p-1.5 text-slate-600 hover:text-[#0B1F3A] rounded border border-slate-200 hover:bg-slate-50"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void archiveExpense(exp.expenseId)}
                          aria-label={`Archive ${exp.reference}`}
                          className="p-1.5 text-slate-600 hover:text-red-700 rounded border border-slate-200 hover:bg-red-50"
                        >
                          <Archive className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add / Edit Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="expense-modal-title"
        >
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h2 id="expense-modal-title" className="font-display font-bold text-lg text-[#0B1F3A]">
                {editingExpense ? 'Edit Expense' : 'Record Expense'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Close modal"
                className="p-1.5 text-slate-500 hover:text-slate-800 rounded"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-4" noValidate>
              {submitError && (
                <div role="alert" className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">
                  {submitError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="exp-date" className="block text-xs font-medium text-slate-700 mb-1">
                    Date *
                  </label>
                  <input
                    id="exp-date"
                    type="date"
                    value={form.expenseDate}
                    onChange={(e) => setForm((p) => ({ ...p, expenseDate: e.target.value }))}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                  {errors.expenseDate && (
                    <p className="mt-1 text-xs text-red-600">{errors.expenseDate}</p>
                  )}
                </div>

                <div>
                  <label htmlFor="exp-ref" className="block text-xs font-medium text-slate-700 mb-1">
                    Receipt / Reference *
                  </label>
                  <input
                    id="exp-ref"
                    type="text"
                    maxLength={50}
                    value={form.reference}
                    onChange={(e) => setForm((p) => ({ ...p, reference: e.target.value }))}
                    placeholder="e.g. EXP-2026-014"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                  {errors.reference && (
                    <p className="mt-1 text-xs text-red-600">{errors.reference}</p>
                  )}
                </div>

                <div className="sm:col-span-2">
                  <label htmlFor="exp-supplier" className="block text-xs font-medium text-slate-700 mb-1">
                    Supplier / Vendor *
                  </label>
                  <input
                    id="exp-supplier"
                    type="text"
                    maxLength={120}
                    value={form.supplier}
                    onChange={(e) => setForm((p) => ({ ...p, supplier: e.target.value }))}
                    placeholder="e.g. Eskom / Makro / Engen"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                  {errors.supplier && (
                    <p className="mt-1 text-xs text-red-600">{errors.supplier}</p>
                  )}
                </div>

                <div>
                  <label htmlFor="exp-cat" className="block text-xs font-medium text-slate-700 mb-1">
                    Category *
                  </label>
                  <select
                    id="exp-cat"
                    value={form.category}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, category: e.target.value as ExpenseCategory }))
                    }
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-teal-600"
                  >
                    {EXPENSE_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="exp-amt" className="block text-xs font-medium text-slate-700 mb-1">
                    Total amount (ZAR) *
                  </label>
                  <input
                    id="exp-amt"
                    type="number"
                    step="0.01"
                    min="0.01"
                    value={form.amountZar}
                    onChange={(e) => setForm((p) => ({ ...p, amountZar: e.target.value }))}
                    placeholder="850.00"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                  {errors.amountZar && (
                    <p className="mt-1 text-xs text-red-600">{errors.amountZar}</p>
                  )}
                </div>

                <div className="sm:col-span-2">
                  <label className="inline-flex items-center gap-2.5 cursor-pointer py-1">
                    <input
                      type="checkbox"
                      checked={form.vatIncluded}
                      onChange={(e) => setForm((p) => ({ ...p, vatIncluded: e.target.checked }))}
                      className="w-4 h-4 rounded border-slate-300 text-teal-600 focus:ring-teal-600"
                    />
                    <span className="text-sm text-slate-700">
                      Amount includes 15% VAT
                    </span>
                  </label>
                </div>

                <div className="sm:col-span-2">
                  <label htmlFor="exp-notes" className="block text-xs font-medium text-slate-700 mb-1">
                    Notes (optional)
                  </label>
                  <textarea
                    id="exp-notes"
                    rows={2}
                    maxLength={400}
                    value={form.notes}
                    onChange={(e) => setForm((p) => ({ ...p, notes: e.target.value }))}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                </div>
              </div>

              <div className="pt-4 border-t border-slate-200 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 text-sm font-medium text-slate-700 border border-slate-300 rounded-lg hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 text-sm font-semibold text-white bg-[#0B1F3A] hover:bg-[#122E54] disabled:opacity-60 rounded-lg"
                >
                  {submitting ? 'Saving...' : editingExpense ? 'Save Changes' : 'Save Expense'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
