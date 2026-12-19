import React, { useMemo, useState } from 'react';
import { Archive, Edit3, Package, Plus, RotateCcw, Search, X } from 'lucide-react';
import { useBusinessData } from '../context/BusinessDataContext';
import { formatZar } from '../data/demoDashboard';
import { validateProductForm } from '../lib/validation';
import type { Product, ProductFormInput } from '../types/kenvora';

const EMPTY_FORM: ProductFormInput = {
  name: '',
  sku: '',
  type: 'service',
  unit: 'each',
  unitPriceZar: '',
  vatRate: 15,
  description: '',
};

export function ProductsPage() {
  const {
    products,
    loadingData,
    createProduct,
    updateProduct,
    setProductStatus,
  } = useBusinessData();

  const [typeFilter, setTypeFilter] = useState<'all' | 'service' | 'product' | 'archived'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [form, setForm] = useState<ProductFormInput>(EMPTY_FORM);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products.filter((p) => {
      const matchesTab =
        typeFilter === 'archived'
          ? p.status === 'archived'
          : typeFilter === 'all'
            ? p.status === 'active'
            : p.status === 'active' && p.type === typeFilter;
      const matchesQuery =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q);
      return matchesTab && matchesQuery;
    });
  }, [products, typeFilter, searchQuery]);

  const openCreateModal = () => {
    setEditingProduct(null);
    setForm(EMPTY_FORM);
    setErrors({});
    setSubmitError(null);
    setModalOpen(true);
  };

  const openEditModal = (product: Product) => {
    setEditingProduct(product);
    setForm({
      name: product.name,
      sku: product.sku,
      type: product.type,
      unit: product.unit,
      unitPriceZar: String(product.unitPriceZar),
      vatRate: product.vatRate,
      description: product.description,
    });
    setErrors({});
    setSubmitError(null);
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);
    const validation = validateProductForm(form);
    if (Object.keys(validation).length > 0) {
      setErrors(validation);
      return;
    }

    setSubmitting(true);
    try {
      if (editingProduct) {
        await updateProduct(editingProduct.productId, form);
      } else {
        await createProduct(form);
      }
      setModalOpen(false);
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Failed to save item.');
    } finally {
      setSubmitting(false);
    }
  };

  const activeServices = products.filter((p) => p.status === 'active' && p.type === 'service').length;
  const activeProducts = products.filter((p) => p.status === 'active' && p.type === 'product').length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <p className="text-xs font-medium text-slate-500">
          Services: <span className="font-mono text-[#0B1F3A] tabular-nums">{activeServices}</span>
          <span aria-hidden="true"> · </span>
          Products: <span className="font-mono text-[#0B1F3A] tabular-nums">{activeProducts}</span>
        </p>

        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-teal-600 hover:bg-teal-700 rounded-lg transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>Add Product or Service</span>
        </button>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start">
            {(
              [
                { id: 'all', label: 'All Active' },
                { id: 'service', label: 'Services' },
                { id: 'product', label: 'Products' },
                { id: 'archived', label: 'Archived' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setTypeFilter(tab.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  typeFilter === tab.id
                    ? 'bg-white text-[#0B1F3A] shadow-sm'
                    : 'text-slate-600 hover:text-[#0B1F3A]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="relative w-full md:w-72">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search name, SKU, description..."
              aria-label="Search products and services"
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
        ) : filteredProducts.length === 0 ? (
          <div className="p-12 text-center">
            <div className="w-11 h-11 rounded-lg bg-slate-100 text-[#0B1F3A] flex items-center justify-center mx-auto mb-3">
              <Package className="w-5 h-5" />
            </div>
            <h2 className="font-display font-semibold text-base text-[#0B1F3A] mb-1">
              {products.length === 0 ? 'No catalogue items yet' : 'No matching items'}
            </h2>
            <p className="text-sm text-slate-500 max-w-md mx-auto mb-5">
              {products.length === 0
                ? 'Save your billable services and stock products with ZAR unit prices and VAT rates for fast quoting and invoicing.'
                : 'Try changing the category tab or search filter.'}
            </p>
            {products.length === 0 && (
              <button
                type="button"
                onClick={openCreateModal}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-[#0B1F3A] hover:bg-[#122E54] rounded-lg transition-colors"
              >
                <Plus className="w-4 h-4" />
                <span>Add First Item</span>
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-600">
                  <th className="py-3 px-5">Item</th>
                  <th className="py-3 px-5">Type</th>
                  <th className="py-3 px-5">Unit</th>
                  <th className="py-3 px-5">VAT</th>
                  <th className="py-3 px-5 text-right">Unit Price (excl. VAT)</th>
                  <th className="py-3 px-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredProducts.map((item) => (
                  <tr key={item.productId} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3.5 px-5">
                      <div className="font-medium text-[#0B1F3A]">{item.name}</div>
                      <div className="text-xs text-slate-500">
                        {item.sku ? <span className="font-mono">{item.sku} · </span> : null}
                        {item.description || '—'}
                      </div>
                    </td>
                    <td className="py-3.5 px-5 text-xs text-slate-700 capitalize">{item.type}</td>
                    <td className="py-3.5 px-5 text-xs text-slate-600">{item.unit}</td>
                    <td className="py-3.5 px-5 font-mono text-xs text-slate-600 tabular-nums">
                      {item.vatRate}%
                    </td>
                    <td className="py-3.5 px-5 text-right font-mono font-medium text-[#0B1F3A] tabular-nums whitespace-nowrap">
                      {formatZar(item.unitPriceZar)}
                    </td>
                    <td className="py-3.5 px-5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => openEditModal(item)}
                          aria-label={`Edit ${item.name}`}
                          className="p-1.5 text-slate-600 hover:text-[#0B1F3A] rounded border border-slate-200 hover:bg-slate-50"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            void setProductStatus(
                              item.productId,
                              item.status === 'active' ? 'archived' : 'active'
                            )
                          }
                          aria-label={
                            item.status === 'active'
                              ? `Archive ${item.name}`
                              : `Restore ${item.name}`
                          }
                          className="p-1.5 text-slate-600 hover:text-[#0B1F3A] rounded border border-slate-200 hover:bg-slate-50"
                        >
                          {item.status === 'active' ? (
                            <Archive className="w-3.5 h-3.5" />
                          ) : (
                            <RotateCcw className="w-3.5 h-3.5" />
                          )}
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
          aria-labelledby="product-modal-title"
        >
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h2 id="product-modal-title" className="font-display font-bold text-lg text-[#0B1F3A]">
                {editingProduct ? 'Edit Catalogue Item' : 'Add Product or Service'}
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
                <div className="sm:col-span-2">
                  <label htmlFor="prod-name" className="block text-xs font-medium text-slate-700 mb-1">
                    Item name *
                  </label>
                  <input
                    id="prod-name"
                    type="text"
                    required
                    maxLength={120}
                    value={form.name}
                    onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                    placeholder="e.g. Monthly Bookkeeping Retainer"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                  {errors.name && <p className="mt-1 text-xs text-red-600">{errors.name}</p>}
                </div>

                <div>
                  <label htmlFor="prod-type" className="block text-xs font-medium text-slate-700 mb-1">
                    Type *
                  </label>
                  <select
                    id="prod-type"
                    value={form.type}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, type: e.target.value as 'service' | 'product' }))
                    }
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-teal-600"
                  >
                    <option value="service">Service</option>
                    <option value="product">Product</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="prod-sku" className="block text-xs font-medium text-slate-700 mb-1">
                    SKU / Code (optional)
                  </label>
                  <input
                    id="prod-sku"
                    type="text"
                    maxLength={40}
                    value={form.sku}
                    onChange={(e) => setForm((p) => ({ ...p, sku: e.target.value }))}
                    placeholder="e.g. SRV-01"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                </div>

                <div>
                  <label htmlFor="prod-price" className="block text-xs font-medium text-slate-700 mb-1">
                    Unit price (ZAR, excl. VAT) *
                  </label>
                  <input
                    id="prod-price"
                    type="number"
                    step="0.01"
                    min="0"
                    required
                    value={form.unitPriceZar}
                    onChange={(e) => setForm((p) => ({ ...p, unitPriceZar: e.target.value }))}
                    placeholder="1250.00"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                  {errors.unitPriceZar && (
                    <p className="mt-1 text-xs text-red-600">{errors.unitPriceZar}</p>
                  )}
                </div>

                <div>
                  <label htmlFor="prod-unit" className="block text-xs font-medium text-slate-700 mb-1">
                    Unit *
                  </label>
                  <input
                    id="prod-unit"
                    type="text"
                    maxLength={30}
                    required
                    value={form.unit}
                    onChange={(e) => setForm((p) => ({ ...p, unit: e.target.value }))}
                    placeholder="each / hour / day"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                  {errors.unit && <p className="mt-1 text-xs text-red-600">{errors.unit}</p>}
                </div>

                <div className="sm:col-span-2">
                  <label htmlFor="prod-vat" className="block text-xs font-medium text-slate-700 mb-1">
                    Tax / VAT Rate
                  </label>
                  <select
                    id="prod-vat"
                    value={form.vatRate}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, vatRate: Number(e.target.value) === 0 ? 0 : 15 }))
                    }
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-teal-600"
                  >
                    <option value={15}>Standard Rated (15% VAT)</option>
                    <option value={0}>Zero-Rated / Exempt (0% VAT)</option>
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <label htmlFor="prod-desc" className="block text-xs font-medium text-slate-700 mb-1">
                    Description (optional)
                  </label>
                  <textarea
                    id="prod-desc"
                    rows={2}
                    maxLength={300}
                    value={form.description}
                    onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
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
                  {submitting ? 'Saving...' : editingProduct ? 'Save Changes' : 'Create Item'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
