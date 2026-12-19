import React, { useMemo, useState } from 'react';
import { Archive, Edit3, Lock, Plus, RotateCcw, Search, Users, X } from 'lucide-react';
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
import { validateCustomerForm } from '../lib/validation';
import {
  type AppRoute,
  type Customer,
  type CustomerFormInput,
} from '../types/kenvora';
import { EntitlementBanner, EntitlementModal } from './EntitlementBanner';

interface CustomersPageProps {
  onNavigate: (route: AppRoute) => void;
}

const EMPTY_FORM: CustomerFormInput = {
  name: '',
  contactPerson: '',
  email: '',
  phone: '',
  vatNumber: '',
  address: '',
  city: '',
  province: '',
};

export function CustomersPage({ onNavigate }: CustomersPageProps) {
  const { activeBusiness } = useAuth();
  const {
    customers,
    invoices,
    loadingData,
    createCustomer,
    updateCustomer,
    setCustomerStatus,
  } = useBusinessData();

  const customerBalances = useMemo(() => {
    const map = new Map<string, number>();
    for (const inv of invoices) {
      if (inv.status === 'sent' || inv.status === 'overdue') {
        const due = Math.max(0, inv.totalZar - inv.amountPaidZar);
        map.set(inv.customerId, (map.get(inv.customerId) || 0) + due);
      }
    }
    return map;
  }, [invoices]);

  const [statusFilter, setStatusFilter] = useState<'active' | 'archived' | 'all'>('active');
  const [searchQuery, setSearchQuery] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState<Customer | null>(null);
  const [form, setForm] = useState<CustomerFormInput>(EMPTY_FORM);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [limitModalOpen, setLimitModalOpen] = useState(false);

  const activeCount = useMemo(
    () => customers.filter((c) => c.status === 'active').length,
    [customers]
  );
  const archivedCount = customers.length - activeCount;

  const tier = activeBusiness?.subscriptionTier || 'free_trial';
  const status = activeBusiness?.subscriptionStatus || 'trial';
  const effectiveTier = resolveEffectiveTier(tier, status);
  const effectivePlan = getPlanForTier(effectiveTier);
  const customerLimit = getLimitForTier(tier, 'maxCustomers', status);
  const canAddCustomer = isWithinLimit(tier, 'maxCustomers', activeCount, status);

  const filteredCustomers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return customers.filter((c) => {
      const matchesStatus = statusFilter === 'all' || c.status === statusFilter;
      const matchesQuery =
        !q ||
        c.name.toLowerCase().includes(q) ||
        c.contactPerson.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q) ||
        c.city.toLowerCase().includes(q);
      return matchesStatus && matchesQuery;
    });
  }, [customers, statusFilter, searchQuery]);

  const openCreateModal = () => {
    if (!canAddCustomer) {
      setLimitModalOpen(true);
      return;
    }
    setEditingCustomer(null);
    setForm(EMPTY_FORM);
    setErrors({});
    setSubmitError(null);
    setModalOpen(true);
  };

  const openEditModal = (customer: Customer) => {
    setEditingCustomer(customer);
    setForm({
      name: customer.name,
      contactPerson: customer.contactPerson,
      email: customer.email,
      phone: customer.phone,
      vatNumber: customer.vatNumber,
      address: customer.address,
      city: customer.city,
      province: customer.province || '',
    });
    setErrors({});
    setSubmitError(null);
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);
    const validation = validateCustomerForm(form);
    if (Object.keys(validation).length > 0) {
      setErrors(validation);
      return;
    }

    setSubmitting(true);
    try {
      if (editingCustomer) {
        await updateCustomer(editingCustomer.customerId, form);
      } else {
        if (!canAddCustomer) {
          setModalOpen(false);
          setLimitModalOpen(true);
          return;
        }
        await createCustomer(form);
      }
      setModalOpen(false);
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Failed to save customer.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      {!canAddCustomer && (
        <EntitlementBanner
          title={`Customer limit reached on ${effectivePlan.name}`}
          description={`Your workspace has ${activeCount} of ${formatLimit(customerLimit)} active customers allowed on ${effectivePlan.name}. Existing customers remain visible and editable, and archiving or upgrading unlocks more capacity.`}
          ctaLabel="View Plans"
          onNavigate={onNavigate}
        />
      )}

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-slate-500">
            Active customers:{' '}
            <span className="font-mono text-[#0B1F3A] tabular-nums">
              {activeCount} / {formatLimit(customerLimit)}
            </span>
            <span aria-hidden="true"> · </span>
            Archived: <span className="font-mono text-slate-700 tabular-nums">{archivedCount}</span>
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className={`inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
            canAddCustomer
              ? 'text-white bg-teal-600 hover:bg-teal-700'
              : 'text-[#0B1F3A] bg-white border border-slate-300 hover:bg-slate-50'
          }`}
        >
          {canAddCustomer ? <Plus className="w-4 h-4" /> : <Lock className="w-4 h-4" />}
          <span>Add Customer</span>
        </button>
      </div>

      {/* Filter & Search Bar */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start">
            {(['active', 'archived', 'all'] as const).map((tab) => (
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

          <div className="relative w-full md:w-72">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search customer, contact, email..."
              aria-label="Search customers"
              className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600 focus:border-teal-600"
            />
          </div>
        </div>

        {loadingData ? (
          <div className="p-8 space-y-3">
            {[1, 2, 3].map((row) => (
              <div key={row} className="h-10 bg-slate-100 rounded animate-pulse" />
            ))}
          </div>
        ) : filteredCustomers.length === 0 ? (
          <div className="p-12 text-center">
            <div className="w-11 h-11 rounded-lg bg-slate-100 text-[#0B1F3A] flex items-center justify-center mx-auto mb-3">
              <Users className="w-5 h-5" />
            </div>
            <h2 className="font-display font-semibold text-base text-[#0B1F3A] mb-1">
              {customers.length === 0 ? 'No customers added yet' : 'No matching customers'}
            </h2>
            <p className="text-sm text-slate-500 max-w-md mx-auto mb-5">
              {customers.length === 0
                ? 'Add your business or individual clients to issue quotations and tax invoices.'
                : 'Try adjusting your search term or status filter.'}
            </p>
            {customers.length === 0 && (
              <button
                type="button"
                onClick={openCreateModal}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-[#0B1F3A] hover:bg-[#122E54] rounded-lg transition-colors"
              >
                <Plus className="w-4 h-4" />
                <span>Add First Customer</span>
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-600">
                  <th className="py-3 px-5">Customer</th>
                  <th className="py-3 px-5">Contact</th>
                  <th className="py-3 px-5">VAT No.</th>
                  <th className="py-3 px-5">Location</th>
                  <th className="py-3 px-5 text-right">Open Balance</th>
                  <th className="py-3 px-5">Status</th>
                  <th className="py-3 px-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredCustomers.map((customer) => {
                  const openBalance = customerBalances.get(customer.customerId) || 0;
                  return (
                  <tr key={customer.customerId} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3.5 px-5">
                      <div className="font-medium text-[#0B1F3A]">{customer.name}</div>
                      {customer.contactPerson && (
                        <div className="text-xs text-slate-500">{customer.contactPerson}</div>
                      )}
                    </td>
                    <td className="py-3.5 px-5">
                      <div className="text-xs text-slate-700">{customer.email || '—'}</div>
                      <div className="text-xs text-slate-500 font-mono">{customer.phone || '—'}</div>
                    </td>
                    <td className="py-3.5 px-5 font-mono text-xs text-slate-600">
                      {customer.vatNumber || '—'}
                    </td>
                    <td className="py-3.5 px-5 text-xs text-slate-600">
                      {[customer.city, customer.province].filter(Boolean).join(', ') || '—'}
                    </td>
                    <td className="py-3.5 px-5 text-right font-mono text-xs tabular-nums whitespace-nowrap">
                      <span className={openBalance > 0 ? 'font-semibold text-[#0B1F3A]' : 'text-slate-400'}>
                        {formatZar(openBalance)}
                      </span>
                    </td>
                    <td className="py-3.5 px-5 text-xs font-medium">
                      <span className={customer.status === 'active' ? 'text-teal-700' : 'text-slate-500'}>
                        {customer.status === 'active' ? 'Active' : 'Archived'}
                      </span>
                    </td>
                    <td className="py-3.5 px-5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => openEditModal(customer)}
                          aria-label={`Edit ${customer.name}`}
                          className="p-1.5 text-slate-600 hover:text-[#0B1F3A] rounded border border-slate-200 hover:bg-slate-50"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (customer.status === 'archived' && !canAddCustomer) {
                              setLimitModalOpen(true);
                              return;
                            }
                            void setCustomerStatus(
                              customer.customerId,
                              customer.status === 'active' ? 'archived' : 'active'
                            );
                          }}
                          aria-label={
                            customer.status === 'active'
                              ? `Archive ${customer.name}`
                              : `Restore ${customer.name}`
                          }
                          className="p-1.5 text-slate-600 hover:text-[#0B1F3A] rounded border border-slate-200 hover:bg-slate-50"
                        >
                          {customer.status === 'active' ? (
                            <Archive className="w-3.5 h-3.5" />
                          ) : (
                            <RotateCcw className="w-3.5 h-3.5" />
                          )}
                        </button>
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

      {/* Add / Edit Customer Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="customer-modal-title"
        >
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-xl max-h-[90vh] overflow-y-auto">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h2 id="customer-modal-title" className="font-display font-bold text-lg text-[#0B1F3A]">
                {editingCustomer ? 'Edit Customer' : 'Add New Customer'}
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
                  <label htmlFor="cust-name" className="block text-xs font-medium text-slate-700 mb-1">
                    Company or customer name *
                  </label>
                  <input
                    id="cust-name"
                    type="text"
                    required
                    maxLength={120}
                    value={form.name}
                    onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                    placeholder="e.g. Meridian Supply Co."
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                  {errors.name && <p className="mt-1 text-xs text-red-600">{errors.name}</p>}
                </div>

                <div>
                  <label htmlFor="cust-contact" className="block text-xs font-medium text-slate-700 mb-1">
                    Contact person
                  </label>
                  <input
                    id="cust-contact"
                    type="text"
                    maxLength={100}
                    value={form.contactPerson}
                    onChange={(e) => setForm((p) => ({ ...p, contactPerson: e.target.value }))}
                    placeholder="e.g. Alex Morgan"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                </div>

                <div>
                  <label htmlFor="cust-email" className="block text-xs font-medium text-slate-700 mb-1">
                    Email address
                  </label>
                  <input
                    id="cust-email"
                    type="email"
                    maxLength={120}
                    value={form.email}
                    onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
                    placeholder="accounts@client.com"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                  {errors.email && <p className="mt-1 text-xs text-red-600">{errors.email}</p>}
                </div>

                <div>
                  <label htmlFor="cust-phone" className="block text-xs font-medium text-slate-700 mb-1">
                    Telephone
                  </label>
                  <input
                    id="cust-phone"
                    type="tel"
                    maxLength={30}
                    value={form.phone}
                    onChange={(e) => setForm((p) => ({ ...p, phone: e.target.value }))}
                    placeholder="+00 000 000 0000"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                </div>

                <div>
                  <label htmlFor="cust-vat" className="block text-xs font-medium text-slate-700 mb-1">
                    Customer VAT number
                  </label>
                  <input
                    id="cust-vat"
                    type="text"
                    maxLength={20}
                    value={form.vatNumber}
                    onChange={(e) => setForm((p) => ({ ...p, vatNumber: e.target.value }))}
                    placeholder="Optional 10-digit VAT"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label htmlFor="cust-address" className="block text-xs font-medium text-slate-700 mb-1">
                    Street address
                  </label>
                  <input
                    id="cust-address"
                    type="text"
                    maxLength={250}
                    value={form.address}
                    onChange={(e) => setForm((p) => ({ ...p, address: e.target.value }))}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                </div>

                <div>
                  <label htmlFor="cust-city" className="block text-xs font-medium text-slate-700 mb-1">
                    City
                  </label>
                  <input
                    id="cust-city"
                    type="text"
                    maxLength={80}
                    value={form.city}
                    onChange={(e) => setForm((p) => ({ ...p, city: e.target.value }))}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                </div>

                <div>
                  <label htmlFor="cust-province" className="block text-xs font-medium text-slate-700 mb-1">
                    State / Province / Region
                  </label>
                  <input
                    id="cust-province"
                    type="text"
                    maxLength={60}
                    value={form.province}
                    onChange={(e) => setForm((p) => ({ ...p, province: e.target.value }))}
                    placeholder="Enter state or region"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-teal-600"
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
                  {submitting ? 'Saving...' : editingCustomer ? 'Save Changes' : 'Create Customer'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {limitModalOpen && (
        <EntitlementModal
          title="Customer limit reached"
          description={`You have reached the ${formatLimit(customerLimit)} active customer limit on ${effectivePlan.name}. Archive an inactive customer or compare higher plans to keep adding new clients.`}
          currentPlanLabel={effectivePlan.name}
          recommendedPlanLabel={effectiveTier === 'free_trial' ? 'Starter' : 'Growth'}
          onClose={() => setLimitModalOpen(false)}
          onNavigate={onNavigate}
        />
      )}
    </div>
  );
}
