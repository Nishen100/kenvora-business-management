import type {
  BusinessFormInput,
  CustomerFormInput,
  ExpenseFormInput,
  LineItem,
  ProductFormInput,
} from '../types/kenvora';

/**
 * Validation constants strictly synchronized with firebase-blueprint.json
 * and firestore.rules so client checks mirror server security rules.
 */
export const FIELD_LIMITS = {
  id: { min: 1, max: 128, pattern: /^[a-zA-Z0-9_-]+$/ },
  fullName: { min: 2, max: 100 },
  email: { min: 5, max: 120, pattern: /^[^\s@]+@[^\s@]+\.[^\s@]+$/ },
  phone: { min: 0, max: 30 },
  businessName: { min: 2, max: 120 },
  industry: { min: 2, max: 80 },
  registrationNumber: { min: 0, max: 40 },
  vatNumber: { min: 0, max: 20 },
  address: { min: 0, max: 250 },
  city: { min: 0, max: 80 },
  province: { min: 0, max: 60 },
  customerName: { min: 2, max: 120 },
  contactPerson: { min: 0, max: 100 },
  productName: { min: 2, max: 120 },
  sku: { min: 0, max: 40 },
  unit: { min: 1, max: 30 },
  productDescription: { min: 0, max: 300 },
  docNumber: { min: 2, max: 40 },
  lineDescription: { min: 1, max: 160 },
  notes: { min: 0, max: 500 },
  expenseRef: { min: 1, max: 50 },
  supplier: { min: 2, max: 120 },
  expenseNotes: { min: 0, max: 400 },
  passwordMin: 8,
} as const;

export function validateEmail(email: string): string | null {
  const trimmed = email.trim();
  if (trimmed.length < FIELD_LIMITS.email.min) {
    return 'Please enter a valid email address.';
  }
  if (trimmed.length > FIELD_LIMITS.email.max) {
    return `Email must be ${FIELD_LIMITS.email.max} characters or fewer.`;
  }
  if (!FIELD_LIMITS.email.pattern.test(trimmed)) {
    return 'Please enter a valid email format (e.g. name@company.com).';
  }
  return null;
}

export function validateFullName(name: string): string | null {
  const trimmed = name.trim();
  if (trimmed.length < FIELD_LIMITS.fullName.min) {
    return `Full name must be at least ${FIELD_LIMITS.fullName.min} characters.`;
  }
  if (trimmed.length > FIELD_LIMITS.fullName.max) {
    return `Full name must be ${FIELD_LIMITS.fullName.max} characters or fewer.`;
  }
  return null;
}

export function validatePassword(password: string): string | null {
  if (password.length < FIELD_LIMITS.passwordMin) {
    return `Password must be at least ${FIELD_LIMITS.passwordMin} characters.`;
  }
  return null;
}

export function validateBusinessForm(input: BusinessFormInput): Record<string, string> {
  const errors: Record<string, string> = {};

  const name = input.name.trim();
  if (name.length < FIELD_LIMITS.businessName.min) {
    errors.name = `Business name must be at least ${FIELD_LIMITS.businessName.min} characters.`;
  } else if (name.length > FIELD_LIMITS.businessName.max) {
    errors.name = `Business name must be ${FIELD_LIMITS.businessName.max} characters or fewer.`;
  }

  const industry = input.industry.trim();
  if (industry.length < FIELD_LIMITS.industry.min) {
    errors.industry = 'Please select or enter your business industry.';
  } else if (industry.length > FIELD_LIMITS.industry.max) {
    errors.industry = `Industry must be ${FIELD_LIMITS.industry.max} characters or fewer.`;
  }

  const emailError = validateEmail(input.email);
  if (emailError) {
    errors.email = emailError;
  }

  if (input.registrationNumber.trim().length > FIELD_LIMITS.registrationNumber.max) {
    errors.registrationNumber = `Registration number must be ${FIELD_LIMITS.registrationNumber.max} characters or fewer.`;
  }

  if (input.vatRegistered) {
    const vat = input.vatNumber.trim();
    if (vat.length === 0) {
      errors.vatNumber = 'Please enter your VAT / Tax ID or disable tax registration.';
    } else if (vat.length > FIELD_LIMITS.vatNumber.max) {
      errors.vatNumber = `VAT number must be ${FIELD_LIMITS.vatNumber.max} characters or fewer.`;
    }
  } else if (input.vatNumber.trim().length > FIELD_LIMITS.vatNumber.max) {
    errors.vatNumber = `VAT number must be ${FIELD_LIMITS.vatNumber.max} characters or fewer.`;
  }

  if (input.phone.trim().length > FIELD_LIMITS.phone.max) {
    errors.phone = `Phone number must be ${FIELD_LIMITS.phone.max} characters or fewer.`;
  }
  if (input.address.trim().length > FIELD_LIMITS.address.max) {
    errors.address = `Street address must be ${FIELD_LIMITS.address.max} characters or fewer.`;
  }
  if (input.city.trim().length > FIELD_LIMITS.city.max) {
    errors.city = `City must be ${FIELD_LIMITS.city.max} characters or fewer.`;
  }
  if (input.province.trim().length > FIELD_LIMITS.province.max) {
    errors.province = `State / region must be ${FIELD_LIMITS.province.max} characters or fewer.`;
  }

  return errors;
}

export function validateCustomerForm(input: CustomerFormInput): Record<string, string> {
  const errors: Record<string, string> = {};
  const name = input.name.trim();
  if (name.length < FIELD_LIMITS.customerName.min) {
    errors.name = `Customer name must be at least ${FIELD_LIMITS.customerName.min} characters.`;
  } else if (name.length > FIELD_LIMITS.customerName.max) {
    errors.name = `Customer name must be ${FIELD_LIMITS.customerName.max} characters or fewer.`;
  }
  if (input.email.trim()) {
    const emailErr = validateEmail(input.email);
    if (emailErr) errors.email = emailErr;
  }
  if (input.contactPerson.trim().length > FIELD_LIMITS.contactPerson.max) {
    errors.contactPerson = `Contact person must be ${FIELD_LIMITS.contactPerson.max} characters or fewer.`;
  }
  if (input.phone.trim().length > FIELD_LIMITS.phone.max) {
    errors.phone = `Phone must be ${FIELD_LIMITS.phone.max} characters or fewer.`;
  }
  if (input.vatNumber.trim().length > FIELD_LIMITS.vatNumber.max) {
    errors.vatNumber = `VAT number must be ${FIELD_LIMITS.vatNumber.max} characters or fewer.`;
  }
  return errors;
}

export function validateProductForm(input: ProductFormInput): Record<string, string> {
  const errors: Record<string, string> = {};
  const name = input.name.trim();
  if (name.length < FIELD_LIMITS.productName.min) {
    errors.name = `Item name must be at least ${FIELD_LIMITS.productName.min} characters.`;
  } else if (name.length > FIELD_LIMITS.productName.max) {
    errors.name = `Item name must be ${FIELD_LIMITS.productName.max} characters or fewer.`;
  }
  if (input.unit.trim().length < FIELD_LIMITS.unit.min) {
    errors.unit = 'Unit is required (e.g. each, hour, project).';
  }
  const price = Number(input.unitPriceZar);
  if (Number.isNaN(price) || price < 0 || price > 100000000) {
    errors.unitPriceZar = 'Enter a valid ZAR unit price (0 or greater).';
  }
  if (input.sku.trim().length > FIELD_LIMITS.sku.max) {
    errors.sku = `SKU must be ${FIELD_LIMITS.sku.max} characters or fewer.`;
  }
  if (input.description.trim().length > FIELD_LIMITS.productDescription.max) {
    errors.description = `Description must be ${FIELD_LIMITS.productDescription.max} characters or fewer.`;
  }
  return errors;
}

export function validateLineItems(items: LineItem[]): string | null {
  if (items.length === 0) {
    return 'Add at least one line item.';
  }
  if (items.length > 50) {
    return 'A document can have at most 50 line items.';
  }
  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    if (!item.description.trim() || item.description.trim().length > FIELD_LIMITS.lineDescription.max) {
      return `Line ${i + 1}: enter a description (1–${FIELD_LIMITS.lineDescription.max} characters).`;
    }
    if (Number.isNaN(item.quantity) || item.quantity <= 0 || item.quantity > 100000) {
      return `Line ${i + 1}: quantity must be greater than 0.`;
    }
    if (Number.isNaN(item.unitPriceZar) || item.unitPriceZar < 0 || item.unitPriceZar > 100000000) {
      return `Line ${i + 1}: unit price must be 0 or greater.`;
    }
  }
  return null;
}

export function validateExpenseForm(input: ExpenseFormInput): Record<string, string> {
  const errors: Record<string, string> = {};
  if (!input.expenseDate.trim()) {
    errors.expenseDate = 'Expense date is required.';
  }
  const ref = input.reference.trim();
  if (ref.length < FIELD_LIMITS.expenseRef.min || ref.length > FIELD_LIMITS.expenseRef.max) {
    errors.reference = `Reference must be 1–${FIELD_LIMITS.expenseRef.max} characters.`;
  }
  const supplier = input.supplier.trim();
  if (supplier.length < FIELD_LIMITS.supplier.min || supplier.length > FIELD_LIMITS.supplier.max) {
    errors.supplier = `Supplier must be ${FIELD_LIMITS.supplier.min}–${FIELD_LIMITS.supplier.max} characters.`;
  }
  const amount = Number(input.amountZar);
  if (Number.isNaN(amount) || amount <= 0 || amount > 100000000) {
    errors.amountZar = 'Enter a valid ZAR expense amount greater than 0.';
  }
  if (input.notes.trim().length > FIELD_LIMITS.expenseNotes.max) {
    errors.notes = `Notes must be ${FIELD_LIMITS.expenseNotes.max} characters or fewer.`;
  }
  return errors;
}

export function calculateDocumentTotals(items: LineItem[]): {
  subtotalZar: number;
  vatTotalZar: number;
  totalZar: number;
} {
  let subtotal = 0;
  let vatTotal = 0;
  for (const item of items) {
    const lineSub = Math.round(item.quantity * item.unitPriceZar * 100) / 100;
    const lineVat = Math.round(lineSub * (item.vatRate / 100) * 100) / 100;
    subtotal += lineSub;
    vatTotal += lineVat;
  }
  subtotal = Math.round(subtotal * 100) / 100;
  vatTotal = Math.round(vatTotal * 100) / 100;
  return {
    subtotalZar: subtotal,
    vatTotalZar: vatTotal,
    totalZar: Math.round((subtotal + vatTotal) * 100) / 100,
  };
}

export function generateSafeId(prefix: string): string {
  const randomPart =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 16)
      : `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
  return `${prefix}_${randomPart}`;
}

export function generateSafeBusinessId(): string {
  return generateSafeId('biz');
}

export function todayIsoDate(): string {
  return new Date().toISOString().slice(0, 10);
}

export function addDaysIsoDate(baseIso: string, days: number): string {
  const date = new Date(`${baseIso}T00:00:00`);
  if (Number.isNaN(date.getTime())) return todayIsoDate();
  date.setDate(date.getDate() + days);
  return date.toISOString().slice(0, 10);
}
