import { z } from 'zod';

export const registerSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(100),
  email: z.string().trim().email('Valid email is required').toLowerCase(),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(128)
    .regex(/[A-Za-z]/, 'Password must include a letter')
    .regex(/[0-9]/, 'Password must include a number'),
});

export const loginSchema = z.object({
  email: z.string().trim().email('Valid email is required').toLowerCase(),
  password: z.string().min(1, 'Password is required'),
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().email().toLowerCase(),
});

export const resetPasswordSchema = z.object({
  token: z.string().min(6),
  password: z.string().min(8).max(128),
});

export const updateProfileSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  theme: z.enum(['light', 'dark', 'astrion']).optional(),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(8).max(128),
});

const addressSchema = z.object({
  street: z.string().trim().max(200).optional().default(''),
  city: z.string().trim().max(100).optional().default(''),
  state: z.string().trim().max(100).optional().default(''),
  postalCode: z.string().trim().max(30).optional().default(''),
  country: z.string().trim().max(100).optional().default(''),
});

export const businessSchema = z.object({
  businessName: z.string().trim().min(2, 'Business name is required').max(140),
  businessType: z.string().trim().max(80).optional().default('Services'),
  logo: z.string().max(300000).optional().default(''),
  email: z.string().trim().email('Business email is required'),
  phone: z.string().trim().max(40).optional().default(''),
  website: z.string().trim().max(200).optional().default(''),
  address: addressSchema.optional(),
  country: z.string().trim().min(2).max(100).optional().default('India'),
  currency: z.string().trim().min(3).max(5).toUpperCase().optional().default('INR'),
  locale: z.string().trim().max(20).optional().default('en-IN'),
  taxSettings: z
    .object({
      taxName: z.string().trim().max(40).default('GST'),
      taxRegistrationNumber: z.string().trim().max(60).default(''),
      defaultTaxRate: z.number().min(0).max(100).default(18),
      taxInclusive: z.boolean().optional().default(false),
    })
    .optional(),
  invoicePrefix: z.string().trim().min(1).max(20).optional().default('INV-'),
  nextInvoiceNumber: z.number().int().min(1).max(99999999).optional().default(1001),
  defaultPaymentTerms: z.string().trim().max(60).optional().default('Net 15'),
  defaultNotes: z.string().trim().max(1000).optional().default(''),
  defaultTerms: z.string().trim().max(2000).optional().default(''),
  onboardingCompleted: z.boolean().optional(),
});

export const businessUpdateSchema = businessSchema.partial();

export const customerSchema = z.object({
  name: z.string().trim().min(2, 'Customer name is required').max(120),
  company: z.string().trim().max(120).optional().default(''),
  email: z.string().trim().email('Valid customer email is required').toLowerCase(),
  phone: z.string().trim().max(40).optional().default(''),
  taxNumber: z.string().trim().max(60).optional().default(''),
  address: addressSchema.optional(),
  notes: z.string().trim().max(1000).optional().default(''),
  isActive: z.boolean().optional().default(true),
});

export const customerUpdateSchema = customerSchema.partial();

export const productSchema = z.object({
  name: z.string().trim().min(2, 'Product or service name is required').max(140),
  sku: z.string().trim().max(60).optional().default(''),
  description: z.string().trim().max(1000).optional().default(''),
  type: z.enum(['product', 'service']).optional().default('service'),
  unit: z.string().trim().max(30).optional().default('unit'),
  priceMinor: z.number().int().min(0, 'Price must be zero or positive'),
  taxRate: z.number().min(0).max(100).optional().default(0),
  isActive: z.boolean().optional().default(true),
});

export const productUpdateSchema = productSchema.partial();

export const lineItemSchema = z.object({
  productId: z.string().nullable().optional(),
  name: z.string().trim().min(1, 'Line item name is required').max(200),
  description: z.string().trim().max(1000).optional().default(''),
  sku: z.string().trim().max(60).optional().default(''),
  unit: z.string().trim().max(30).optional().default('unit'),
  quantity: z.number().positive('Quantity must be greater than 0'),
  unitPriceMinor: z.number().int().min(0),
  discountType: z.enum(['percentage', 'fixed']).optional().default('percentage'),
  discountValue: z.number().min(0).optional().default(0),
  taxRate: z.number().min(0).max(100).optional().default(0),
});

export const invoiceCreateSchema = z.object({
  customerId: z.string().min(1, 'Customer is required'),
  issueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Issue date must be YYYY-MM-DD'),
  dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Due date must be YYYY-MM-DD'),
  paymentTerms: z.string().trim().max(60).optional().default('Net 15'),
  invoiceDiscountType: z.enum(['percentage', 'fixed']).optional().default('percentage'),
  invoiceDiscountValue: z.number().min(0).optional().default(0),
  items: z.array(lineItemSchema).min(1, 'At least one line item is required'),
  notes: z.string().trim().max(2000).optional().default(''),
  paymentInstructions: z.string().trim().max(1000).optional().default(''),
  terms: z.string().trim().max(2000).optional().default(''),
  issueImmediately: z.boolean().optional().default(false),
});

export const invoiceUpdateSchema = invoiceCreateSchema.partial();

export const paymentCreateSchema = z.object({
  amountMinor: z.number().int().positive('Payment amount must be positive'),
  method: z.enum(['cash', 'upi', 'bank_transfer', 'card', 'online', 'other']),
  paidAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Payment date must be YYYY-MM-DD'),
  reference: z.string().trim().max(120).optional().default(''),
  notes: z.string().trim().max(500).optional().default(''),
  idempotencyKey: z.string().trim().max(120).optional(),
});

export const expenseCreateSchema = z.object({
  title: z.string().trim().min(2, 'Expense title is required').max(140),
  category: z.enum([
    'Rent',
    'Salary',
    'Electricity',
    'Internet',
    'Transport',
    'Marketing',
    'Software',
    'Equipment',
    'Office supplies',
    'Other',
  ]),
  amountMinor: z.number().int().positive('Amount must be positive'),
  expenseDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be YYYY-MM-DD'),
  vendor: z.string().trim().max(120).optional().default(''),
  notes: z.string().trim().max(1000).optional().default(''),
  receiptUrl: z.string().max(300000).optional().default(''),
});

export const expenseUpdateSchema = expenseCreateSchema.partial();

export const aiDescriptionSchema = z.object({
  mode: z.enum(['invoice', 'quotation']).optional().default('invoice'),
  itemName: z.string().trim().min(2).max(140),
  context: z.string().trim().max(600).optional().default(''),
});

export const aiReminderSchema = z.object({
  invoiceId: z.string().min(1),
  tone: z.enum(['polite', 'firm', 'urgent']).optional().default('polite'),
});

export const aiBusinessSummarySchema = z.object({
  prompt: z.string().trim().min(2).max(1000),
  focus: z.enum(['performance', 'expenses', 'communication', 'general']).optional().default('general'),
});
