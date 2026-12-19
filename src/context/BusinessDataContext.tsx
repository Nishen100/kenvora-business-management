import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  collection,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { calculateDocumentTotals, generateSafeId } from '../lib/validation';
import { useAuth } from './AuthContext';
import type {
  Customer,
  CustomerFormInput,
  Expense,
  ExpenseFormInput,
  Invoice,
  InvoiceStatus,
  LineItem,
  Product,
  ProductFormInput,
  Quotation,
  QuotationStatus,
} from '../types/kenvora';

export interface DocumentDraftInput {
  docNumber: string;
  customerId: string;
  customerName: string;
  issueDate: string;
  expiryOrDueDate: string;
  items: LineItem[];
  notes: string;
}

interface BusinessDataContextValue {
  customers: Customer[];
  products: Product[];
  quotations: Quotation[];
  invoices: Invoice[];
  expenses: Expense[];
  loadingData: boolean;
  dataError: string | null;
  refreshBusinessData: () => Promise<void>;
  createCustomer: (input: CustomerFormInput) => Promise<Customer>;
  updateCustomer: (customerId: string, input: CustomerFormInput) => Promise<void>;
  setCustomerStatus: (customerId: string, status: 'active' | 'archived') => Promise<void>;
  createProduct: (input: ProductFormInput) => Promise<Product>;
  updateProduct: (productId: string, input: ProductFormInput) => Promise<void>;
  setProductStatus: (productId: string, status: 'active' | 'archived') => Promise<void>;
  createQuotation: (input: DocumentDraftInput, initialStatus?: 'draft' | 'sent') => Promise<Quotation>;
  updateQuotation: (quotationId: string, input: DocumentDraftInput) => Promise<void>;
  updateQuotationStatus: (quotationId: string, status: Exclude<QuotationStatus, 'converted'>) => Promise<void>;
  convertQuotationToInvoice: (quotation: Quotation) => Promise<Invoice>;
  createInvoice: (input: DocumentDraftInput, initialStatus?: 'draft' | 'sent' | 'paid') => Promise<Invoice>;
  updateInvoice: (invoiceId: string, input: DocumentDraftInput) => Promise<void>;
  updateInvoiceStatus: (invoiceId: string, status: InvoiceStatus, amountPaidZar?: number) => Promise<void>;
  recordInvoicePayment: (invoiceId: string, amountPaidZar: number) => Promise<void>;
  createExpense: (input: ExpenseFormInput) => Promise<Expense>;
  updateExpense: (expenseId: string, input: ExpenseFormInput) => Promise<void>;
  archiveExpense: (expenseId: string) => Promise<void>;
}

const BusinessDataContext = createContext<BusinessDataContextValue | null>(null);

function sanitizeLineItems(items: LineItem[]): LineItem[] {
  return items.slice(0, 50).map((item) => ({
    description: item.description.trim().slice(0, 160),
    quantity: Math.round(Number(item.quantity) * 100) / 100,
    unitPriceZar: Math.round(Number(item.unitPriceZar) * 100) / 100,
    vatRate: item.vatRate === 0 ? 0 : 15,
  }));
}

export function BusinessDataProvider({ children }: { children: React.ReactNode }) {
  const { authReady, user, activeBusiness } = useAuth();
  const businessId = activeBusiness?.businessId || null;
  const uid = user?.uid || null;

  const [customers, setCustomers] = useState<Customer[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [quotations, setQuotations] = useState<Quotation[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [loadingData, setLoadingData] = useState(false);
  const [dataError, setDataError] = useState<string | null>(null);

  const fetchScopedCollection = useCallback(
    async <T,>(collectionName: string, targetBusinessId: string): Promise<T[]> => {
      try {
        const q = query(
          collection(db, collectionName),
          where('businessId', '==', targetBusinessId),
          limit(100)
        );
        const snap = await getDocs(q);
        return snap.docs.map((d) => d.data() as T);
      } catch (err) {
        handleFirestoreError(err, OperationType.LIST, collectionName);
      }
    },
    []
  );

  const refreshBusinessData = useCallback(async () => {
    if (!authReady || !uid || !businessId) {
      setCustomers([]);
      setProducts([]);
      setQuotations([]);
      setInvoices([]);
      setExpenses([]);
      setDataError(null);
      return;
    }

    setLoadingData(true);
    setDataError(null);
    try {
      const [custList, prodList, quoteList, invList, expList] = await Promise.all([
        fetchScopedCollection<Customer>('customers', businessId),
        fetchScopedCollection<Product>('products', businessId),
        fetchScopedCollection<Quotation>('quotations', businessId),
        fetchScopedCollection<Invoice>('invoices', businessId),
        fetchScopedCollection<Expense>('expenses', businessId),
      ]);

      setCustomers(custList.sort((a, b) => a.name.localeCompare(b.name)));
      setProducts(prodList.sort((a, b) => a.name.localeCompare(b.name)));
      setQuotations(quoteList.sort((a, b) => b.issueDate.localeCompare(a.issueDate)));
      setInvoices(invList.sort((a, b) => b.issueDate.localeCompare(a.issueDate)));
      setExpenses(expList.sort((a, b) => b.expenseDate.localeCompare(a.expenseDate)));
    } catch (err) {
      setDataError(
        err instanceof Error ? err.message : 'Unable to load workspace operations data.'
      );
    } finally {
      setLoadingData(false);
    }
  }, [authReady, uid, businessId, fetchScopedCollection]);

  useEffect(() => {
    void refreshBusinessData();
  }, [refreshBusinessData]);

  const requireContext = useCallback(() => {
    if (!uid || !businessId) {
      throw new Error('An active authenticated business workspace is required.');
    }
    return { uid, businessId };
  }, [uid, businessId]);

  const createCustomer = useCallback(
    async (input: CustomerFormInput): Promise<Customer> => {
      const ctx = requireContext();
      const customerId = generateSafeId('cust');
      const payload = {
        customerId,
        businessId: ctx.businessId,
        createdBy: ctx.uid,
        name: input.name.trim().slice(0, 120),
        contactPerson: input.contactPerson.trim().slice(0, 100),
        email: input.email.trim().toLowerCase().slice(0, 120),
        phone: input.phone.trim().slice(0, 30),
        vatNumber: input.vatNumber.trim().slice(0, 20),
        address: input.address.trim().slice(0, 250),
        city: input.city.trim().slice(0, 80),
        province: input.province.trim().slice(0, 60),
        status: 'active' as const,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      try {
        await setDoc(doc(db, 'customers', customerId), payload);
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `customers/${customerId}`);
      }
      const created: Customer = { ...payload, createdAt: new Date(), updatedAt: new Date() };
      setCustomers((prev) => [...prev, created].sort((a, b) => a.name.localeCompare(b.name)));
      return created;
    },
    [requireContext]
  );

  const updateCustomer = useCallback(
    async (customerId: string, input: CustomerFormInput) => {
      requireContext();
      const patch = {
        name: input.name.trim().slice(0, 120),
        contactPerson: input.contactPerson.trim().slice(0, 100),
        email: input.email.trim().toLowerCase().slice(0, 120),
        phone: input.phone.trim().slice(0, 30),
        vatNumber: input.vatNumber.trim().slice(0, 20),
        address: input.address.trim().slice(0, 250),
        city: input.city.trim().slice(0, 80),
        province: input.province.trim().slice(0, 60),
        updatedAt: serverTimestamp(),
      };
      try {
        await updateDoc(doc(db, 'customers', customerId), patch);
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `customers/${customerId}`);
      }
      setCustomers((prev) =>
        prev
          .map((c) => (c.customerId === customerId ? { ...c, ...patch, updatedAt: new Date() } : c))
          .sort((a, b) => a.name.localeCompare(b.name))
      );
    },
    [requireContext]
  );

  const setCustomerStatus = useCallback(
    async (customerId: string, status: 'active' | 'archived') => {
      requireContext();
      try {
        await updateDoc(doc(db, 'customers', customerId), {
          status,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `customers/${customerId}`);
      }
      setCustomers((prev) =>
        prev.map((c) => (c.customerId === customerId ? { ...c, status } : c))
      );
    },
    [requireContext]
  );

  const createProduct = useCallback(
    async (input: ProductFormInput): Promise<Product> => {
      const ctx = requireContext();
      const productId = generateSafeId('prod');
      const payload = {
        productId,
        businessId: ctx.businessId,
        createdBy: ctx.uid,
        name: input.name.trim().slice(0, 120),
        sku: input.sku.trim().slice(0, 40),
        type: input.type,
        unit: input.unit.trim().slice(0, 30),
        unitPriceZar: Math.round(Number(input.unitPriceZar) * 100) / 100,
        vatRate: input.vatRate,
        description: input.description.trim().slice(0, 300),
        status: 'active' as const,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      try {
        await setDoc(doc(db, 'products', productId), payload);
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `products/${productId}`);
      }
      const created: Product = { ...payload, createdAt: new Date(), updatedAt: new Date() };
      setProducts((prev) => [...prev, created].sort((a, b) => a.name.localeCompare(b.name)));
      return created;
    },
    [requireContext]
  );

  const updateProduct = useCallback(
    async (productId: string, input: ProductFormInput) => {
      requireContext();
      const patch = {
        name: input.name.trim().slice(0, 120),
        sku: input.sku.trim().slice(0, 40),
        type: input.type,
        unit: input.unit.trim().slice(0, 30),
        unitPriceZar: Math.round(Number(input.unitPriceZar) * 100) / 100,
        vatRate: input.vatRate,
        description: input.description.trim().slice(0, 300),
        updatedAt: serverTimestamp(),
      };
      try {
        await updateDoc(doc(db, 'products', productId), patch);
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `products/${productId}`);
      }
      setProducts((prev) =>
        prev
          .map((p) => (p.productId === productId ? { ...p, ...patch, updatedAt: new Date() } : p))
          .sort((a, b) => a.name.localeCompare(b.name))
      );
    },
    [requireContext]
  );

  const setProductStatus = useCallback(
    async (productId: string, status: 'active' | 'archived') => {
      requireContext();
      try {
        await updateDoc(doc(db, 'products', productId), {
          status,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `products/${productId}`);
      }
      setProducts((prev) =>
        prev.map((p) => (p.productId === productId ? { ...p, status } : p))
      );
    },
    [requireContext]
  );

  const createQuotation = useCallback(
    async (
      input: DocumentDraftInput,
      initialStatus: 'draft' | 'sent' = 'draft'
    ): Promise<Quotation> => {
      const ctx = requireContext();
      const quotationId = generateSafeId('qt');
      const cleanItems = sanitizeLineItems(input.items);
      const totals = calculateDocumentTotals(cleanItems);
      const payload = {
        quotationId,
        businessId: ctx.businessId,
        createdBy: ctx.uid,
        quoteNumber: input.docNumber.trim().slice(0, 40),
        customerId: input.customerId,
        customerName: input.customerName.trim().slice(0, 120),
        issueDate: input.issueDate,
        validUntil: input.expiryOrDueDate,
        items: cleanItems,
        subtotalZar: totals.subtotalZar,
        vatTotalZar: totals.vatTotalZar,
        totalZar: totals.totalZar,
        notes: input.notes.trim().slice(0, 500),
        status: initialStatus,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      try {
        await setDoc(doc(db, 'quotations', quotationId), payload);
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `quotations/${quotationId}`);
      }
      const created: Quotation = { ...payload, createdAt: new Date(), updatedAt: new Date() };
      setQuotations((prev) => [created, ...prev]);
      return created;
    },
    [requireContext]
  );

  const updateQuotation = useCallback(
    async (quotationId: string, input: DocumentDraftInput) => {
      requireContext();
      const cleanItems = sanitizeLineItems(input.items);
      const totals = calculateDocumentTotals(cleanItems);
      const patch = {
        quoteNumber: input.docNumber.trim().slice(0, 40),
        customerId: input.customerId,
        customerName: input.customerName.trim().slice(0, 120),
        issueDate: input.issueDate,
        validUntil: input.expiryOrDueDate,
        items: cleanItems,
        subtotalZar: totals.subtotalZar,
        vatTotalZar: totals.vatTotalZar,
        totalZar: totals.totalZar,
        notes: input.notes.trim().slice(0, 500),
        updatedAt: serverTimestamp(),
      };
      try {
        await updateDoc(doc(db, 'quotations', quotationId), patch);
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `quotations/${quotationId}`);
      }
      setQuotations((prev) =>
        prev
          .map((q) => (q.quotationId === quotationId ? { ...q, ...patch, updatedAt: new Date() } : q))
          .sort((a, b) => b.issueDate.localeCompare(a.issueDate))
      );
    },
    [requireContext]
  );

  const updateQuotationStatus = useCallback(
    async (quotationId: string, status: Exclude<QuotationStatus, 'converted'>) => {
      requireContext();
      try {
        await updateDoc(doc(db, 'quotations', quotationId), {
          status,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `quotations/${quotationId}`);
      }
      setQuotations((prev) =>
        prev.map((q) => (q.quotationId === quotationId ? { ...q, status } : q))
      );
    },
    [requireContext]
  );

  const convertQuotationToInvoice = useCallback(
    async (quotation: Quotation): Promise<Invoice> => {
      const ctx = requireContext();
      const invoiceId = generateSafeId('inv');
      const seqNum = String(invoices.length + 1).padStart(3, '0');
      const year = new Date().getFullYear();
      const invoiceNumber = `INV-${year}-${seqNum}`;
      const issueDate = new Date().toISOString().slice(0, 10);
      const due = new Date();
      due.setDate(due.getDate() + 14);
      const dueDate = due.toISOString().slice(0, 10);
      const cleanItems = sanitizeLineItems(quotation.items);
      const totals = calculateDocumentTotals(cleanItems);

      const invoicePayload = {
        invoiceId,
        businessId: ctx.businessId,
        createdBy: ctx.uid,
        invoiceNumber,
        customerId: quotation.customerId,
        customerName: quotation.customerName,
        issueDate,
        dueDate,
        items: cleanItems,
        subtotalZar: totals.subtotalZar,
        vatTotalZar: totals.vatTotalZar,
        totalZar: totals.totalZar,
        amountPaidZar: 0,
        notes: quotation.notes || '',
        status: 'sent' as const,
        sourceQuotationId: quotation.quotationId,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };

      const batch = writeBatch(db);
      batch.set(doc(db, 'invoices', invoiceId), invoicePayload);
      batch.update(doc(db, 'quotations', quotation.quotationId), {
        status: 'converted',
        convertedInvoiceId: invoiceId,
        updatedAt: serverTimestamp(),
      });

      try {
        await batch.commit();
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `invoices/${invoiceId}`);
      }

      const createdInvoice: Invoice = {
        ...invoicePayload,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      setInvoices((prev) => [createdInvoice, ...prev]);
      setQuotations((prev) =>
        prev.map((q) =>
          q.quotationId === quotation.quotationId
            ? { ...q, status: 'converted', convertedInvoiceId: invoiceId }
            : q
        )
      );
      return createdInvoice;
    },
    [requireContext, invoices.length]
  );

  const createInvoice = useCallback(
    async (
      input: DocumentDraftInput,
      initialStatus: 'draft' | 'sent' | 'paid' = 'sent'
    ): Promise<Invoice> => {
      const ctx = requireContext();
      const invoiceId = generateSafeId('inv');
      const cleanItems = sanitizeLineItems(input.items);
      const totals = calculateDocumentTotals(cleanItems);
      const payload = {
        invoiceId,
        businessId: ctx.businessId,
        createdBy: ctx.uid,
        invoiceNumber: input.docNumber.trim().slice(0, 40),
        customerId: input.customerId,
        customerName: input.customerName.trim().slice(0, 120),
        issueDate: input.issueDate,
        dueDate: input.expiryOrDueDate,
        items: cleanItems,
        subtotalZar: totals.subtotalZar,
        vatTotalZar: totals.vatTotalZar,
        totalZar: totals.totalZar,
        amountPaidZar: initialStatus === 'paid' ? totals.totalZar : 0,
        notes: input.notes.trim().slice(0, 500),
        status: initialStatus,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      try {
        await setDoc(doc(db, 'invoices', invoiceId), payload);
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `invoices/${invoiceId}`);
      }
      const created: Invoice = { ...payload, createdAt: new Date(), updatedAt: new Date() };
      setInvoices((prev) => [created, ...prev]);
      return created;
    },
    [requireContext]
  );

  const updateInvoice = useCallback(
    async (invoiceId: string, input: DocumentDraftInput) => {
      requireContext();
      const target = invoices.find((i) => i.invoiceId === invoiceId);
      const cleanItems = sanitizeLineItems(input.items);
      const totals = calculateDocumentTotals(cleanItems);
      const nextStatus: InvoiceStatus =
        target && target.amountPaidZar >= totals.totalZar && totals.totalZar > 0
          ? 'paid'
          : target?.status === 'paid' && target.amountPaidZar < totals.totalZar
            ? 'sent'
            : target?.status || 'sent';

      const patch = {
        invoiceNumber: input.docNumber.trim().slice(0, 40),
        customerId: input.customerId,
        customerName: input.customerName.trim().slice(0, 120),
        issueDate: input.issueDate,
        dueDate: input.expiryOrDueDate,
        items: cleanItems,
        subtotalZar: totals.subtotalZar,
        vatTotalZar: totals.vatTotalZar,
        totalZar: totals.totalZar,
        status: nextStatus,
        updatedAt: serverTimestamp(),
        notes: input.notes.trim().slice(0, 500),
      };
      try {
        await updateDoc(doc(db, 'invoices', invoiceId), patch);
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `invoices/${invoiceId}`);
      }
      setInvoices((prev) =>
        prev
          .map((inv) => (inv.invoiceId === invoiceId ? { ...inv, ...patch, updatedAt: new Date() } : inv))
          .sort((a, b) => b.issueDate.localeCompare(a.issueDate))
      );
    },
    [requireContext, invoices]
  );

  const updateInvoiceStatus = useCallback(
    async (invoiceId: string, status: InvoiceStatus, amountPaidZar?: number) => {
      requireContext();
      const target = invoices.find((i) => i.invoiceId === invoiceId);
      const nextPaid =
        typeof amountPaidZar === 'number'
          ? Math.round(amountPaidZar * 100) / 100
          : status === 'paid' && target
            ? target.totalZar
            : target?.amountPaidZar || 0;

      try {
        await updateDoc(doc(db, 'invoices', invoiceId), {
          status,
          amountPaidZar: nextPaid,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `invoices/${invoiceId}`);
      }

      setInvoices((prev) =>
        prev.map((inv) =>
          inv.invoiceId === invoiceId ? { ...inv, status, amountPaidZar: nextPaid } : inv
        )
      );
    },
    [requireContext, invoices]
  );

  const recordInvoicePayment = useCallback(
    async (invoiceId: string, amountPaidZar: number) => {
      requireContext();
      const target = invoices.find((i) => i.invoiceId === invoiceId);
      if (!target) {
        throw new Error('Invoice could not be found.');
      }
      const clampedPaid = Math.max(0, Math.round(amountPaidZar * 100) / 100);
      const nextStatus: InvoiceStatus =
        clampedPaid >= target.totalZar
          ? 'paid'
          : target.status === 'draft' || target.status === 'paid'
            ? 'sent'
            : target.status;

      try {
        await updateDoc(doc(db, 'invoices', invoiceId), {
          amountPaidZar: clampedPaid,
          status: nextStatus,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `invoices/${invoiceId}`);
      }

      setInvoices((prev) =>
        prev.map((inv) =>
          inv.invoiceId === invoiceId
            ? { ...inv, amountPaidZar: clampedPaid, status: nextStatus, updatedAt: new Date() }
            : inv
        )
      );
    },
    [requireContext, invoices]
  );

  const createExpense = useCallback(
    async (input: ExpenseFormInput): Promise<Expense> => {
      const ctx = requireContext();
      const expenseId = generateSafeId('exp');
      const amount = Math.round(Number(input.amountZar) * 100) / 100;
      const vatAmount = input.vatIncluded
        ? Math.round((amount - amount / 1.15) * 100) / 100
        : 0;

      const payload = {
        expenseId,
        businessId: ctx.businessId,
        createdBy: ctx.uid,
        expenseDate: input.expenseDate,
        reference: input.reference.trim().slice(0, 50),
        supplier: input.supplier.trim().slice(0, 120),
        category: input.category,
        amountZar: amount,
        vatIncluded: Boolean(input.vatIncluded),
        vatAmountZar: vatAmount,
        notes: input.notes.trim().slice(0, 400),
        status: input.status,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };

      try {
        await setDoc(doc(db, 'expenses', expenseId), payload);
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `expenses/${expenseId}`);
      }

      const created: Expense = { ...payload, createdAt: new Date(), updatedAt: new Date() };
      setExpenses((prev) =>
        [created, ...prev].sort((a, b) => b.expenseDate.localeCompare(a.expenseDate))
      );
      return created;
    },
    [requireContext]
  );

  const updateExpense = useCallback(
    async (expenseId: string, input: ExpenseFormInput) => {
      requireContext();
      const amount = Math.round(Number(input.amountZar) * 100) / 100;
      const vatAmount = input.vatIncluded
        ? Math.round((amount - amount / 1.15) * 100) / 100
        : 0;

      const patch = {
        expenseDate: input.expenseDate,
        reference: input.reference.trim().slice(0, 50),
        supplier: input.supplier.trim().slice(0, 120),
        category: input.category,
        amountZar: amount,
        vatIncluded: Boolean(input.vatIncluded),
        vatAmountZar: vatAmount,
        notes: input.notes.trim().slice(0, 400),
        status: input.status,
        updatedAt: serverTimestamp(),
      };

      try {
        await updateDoc(doc(db, 'expenses', expenseId), patch);
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `expenses/${expenseId}`);
      }

      setExpenses((prev) =>
        prev
          .map((e) => (e.expenseId === expenseId ? { ...e, ...patch, updatedAt: new Date() } : e))
          .sort((a, b) => b.expenseDate.localeCompare(a.expenseDate))
      );
    },
    [requireContext]
  );

  const archiveExpense = useCallback(
    async (expenseId: string) => {
      requireContext();
      try {
        await updateDoc(doc(db, 'expenses', expenseId), {
          status: 'archived',
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `expenses/${expenseId}`);
      }
      setExpenses((prev) =>
        prev.map((e) => (e.expenseId === expenseId ? { ...e, status: 'archived' } : e))
      );
    },
    [requireContext]
  );

  const value = useMemo<BusinessDataContextValue>(
    () => ({
      customers,
      products,
      quotations,
      invoices,
      expenses,
      loadingData,
      dataError,
      refreshBusinessData,
      createCustomer,
      updateCustomer,
      setCustomerStatus,
      createProduct,
      updateProduct,
      setProductStatus,
      createQuotation,
      updateQuotation,
      updateQuotationStatus,
      convertQuotationToInvoice,
      createInvoice,
      updateInvoice,
      updateInvoiceStatus,
      recordInvoicePayment,
      createExpense,
      updateExpense,
      archiveExpense,
    }),
    [
      customers,
      products,
      quotations,
      invoices,
      expenses,
      loadingData,
      dataError,
      refreshBusinessData,
      createCustomer,
      updateCustomer,
      setCustomerStatus,
      createProduct,
      updateProduct,
      setProductStatus,
      createQuotation,
      updateQuotation,
      updateQuotationStatus,
      convertQuotationToInvoice,
      createInvoice,
      updateInvoice,
      updateInvoiceStatus,
      recordInvoicePayment,
      createExpense,
      updateExpense,
      archiveExpense,
    ]
  );

  return (
    <BusinessDataContext.Provider value={value}>{children}</BusinessDataContext.Provider>
  );
}

export function useBusinessData(): BusinessDataContextValue {
  const ctx = useContext(BusinessDataContext);
  if (!ctx) {
    throw new Error('useBusinessData must be used inside BusinessDataProvider.');
  }
  return ctx;
}
