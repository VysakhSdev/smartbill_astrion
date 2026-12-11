import mongoose, { Schema } from 'mongoose';

const UserSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
    passwordHash: { type: String, required: true, select: false },
    isEmailVerified: { type: Boolean, default: false },
    verificationToken: { type: String, select: false },
    resetToken: { type: String, select: false },
    resetTokenExpiresAt: { type: Date, select: false },
    status: { type: String, enum: ['active', 'suspended'], default: 'active' },
    preferences: {
      theme: { type: String, enum: ['light', 'dark', 'astrion'], default: 'light' },
    },
  },
  { timestamps: true }
);

const BusinessSchema = new Schema(
  {
    ownerId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    businessName: { type: String, required: true, trim: true },
    businessType: { type: String, default: 'Services' },
    logo: { type: String, default: '' },
    email: { type: String, required: true, trim: true },
    phone: { type: String, default: '' },
    website: { type: String, default: '' },
    address: {
      street: { type: String, default: '' },
      city: { type: String, default: '' },
      state: { type: String, default: '' },
      postalCode: { type: String, default: '' },
      country: { type: String, default: 'India' },
    },
    country: { type: String, default: 'India' },
    currency: { type: String, default: 'INR' },
    locale: { type: String, default: 'en-IN' },
    taxSettings: {
      taxName: { type: String, default: 'GST' },
      taxRegistrationNumber: { type: String, default: '' },
      defaultTaxRate: { type: Number, default: 18 },
      taxInclusive: { type: Boolean, default: false },
    },
    invoicePrefix: { type: String, default: 'INV-' },
    nextInvoiceNumber: { type: Number, default: 1001, min: 1 },
    defaultPaymentTerms: { type: String, default: 'Net 15' },
    defaultNotes: { type: String, default: 'Thank you for your business.' },
    defaultTerms: { type: String, default: 'Payment is due within the specified payment terms.' },
    onboardingCompleted: { type: Boolean, default: false },
  },
  { timestamps: true }
);

const CustomerSchema = new Schema(
  {
    businessId: { type: Schema.Types.ObjectId, ref: 'Business', required: true, index: true },
    name: { type: String, required: true, trim: true },
    company: { type: String, default: '', trim: true },
    email: { type: String, required: true, trim: true, lowercase: true },
    phone: { type: String, default: '' },
    taxNumber: { type: String, default: '' },
    address: {
      street: { type: String, default: '' },
      city: { type: String, default: '' },
      state: { type: String, default: '' },
      postalCode: { type: String, default: '' },
      country: { type: String, default: '' },
    },
    notes: { type: String, default: '' },
    isActive: { type: Boolean, default: true, index: true },
  },
  { timestamps: true }
);
CustomerSchema.index({ businessId: 1, email: 1 });

const ProductSchema = new Schema(
  {
    businessId: { type: Schema.Types.ObjectId, ref: 'Business', required: true, index: true },
    name: { type: String, required: true, trim: true },
    sku: { type: String, default: '', trim: true },
    description: { type: String, default: '' },
    type: { type: String, enum: ['product', 'service'], default: 'service' },
    unit: { type: String, default: 'unit' },
    priceMinor: { type: Number, required: true, min: 0 },
    taxRate: { type: Number, default: 0, min: 0, max: 100 },
    isActive: { type: Boolean, default: true, index: true },
  },
  { timestamps: true }
);

const InvoiceSchema = new Schema(
  {
    businessId: { type: Schema.Types.ObjectId, ref: 'Business', required: true, index: true },
    customerId: { type: Schema.Types.ObjectId, ref: 'Customer', required: true, index: true },
    invoiceNumber: { type: String, required: true },
    status: { type: String, enum: ['draft', 'issued', 'cancelled'], default: 'draft', index: true },
    paymentStatus: { type: String, enum: ['unpaid', 'partial', 'paid', 'overdue'], default: 'unpaid', index: true },
    customerSnapshot: { type: Schema.Types.Mixed, required: true },
    businessSnapshot: { type: Schema.Types.Mixed, required: true },
    items: { type: [Schema.Types.Mixed], required: true },
    currency: { type: String, required: true },
    invoiceDiscountType: { type: String, enum: ['percentage', 'fixed'], default: 'percentage' },
    invoiceDiscountValue: { type: Number, default: 0 },
    subtotalMinor: { type: Number, required: true },
    discountMinor: { type: Number, default: 0 },
    taxTotalMinor: { type: Number, default: 0 },
    totalMinor: { type: Number, required: true },
    paidMinor: { type: Number, default: 0 },
    balanceMinor: { type: Number, required: true },
    issueDate: { type: String, required: true },
    dueDate: { type: String, required: true },
    paymentTerms: { type: String, default: 'Net 15' },
    notes: { type: String, default: '' },
    paymentInstructions: { type: String, default: '' },
    terms: { type: String, default: '' },
    shareToken: { type: String, index: true },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true }
);
InvoiceSchema.index({ businessId: 1, invoiceNumber: 1 }, { unique: true });

const PaymentSchema = new Schema(
  {
    businessId: { type: Schema.Types.ObjectId, ref: 'Business', required: true, index: true },
    invoiceId: { type: Schema.Types.ObjectId, ref: 'Invoice', required: true, index: true },
    amountMinor: { type: Number, required: true, min: 1 },
    currency: { type: String, required: true },
    method: { type: String, enum: ['cash', 'upi', 'bank_transfer', 'card', 'online', 'other'], required: true },
    reference: { type: String, default: '' },
    idempotencyKey: { type: String, default: '' },
    notes: { type: String, default: '' },
    paidAt: { type: String, required: true },
    recordedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true }
);
PaymentSchema.index({ businessId: 1, invoiceId: 1, idempotencyKey: 1 });

const ExpenseSchema = new Schema(
  {
    businessId: { type: Schema.Types.ObjectId, ref: 'Business', required: true, index: true },
    title: { type: String, required: true, trim: true },
    category: {
      type: String,
      enum: ['Rent', 'Salary', 'Electricity', 'Internet', 'Transport', 'Marketing', 'Software', 'Equipment', 'Office supplies', 'Other'],
      default: 'Other',
    },
    amountMinor: { type: Number, required: true, min: 0 },
    currency: { type: String, required: true },
    expenseDate: { type: String, required: true, index: true },
    vendor: { type: String, default: '' },
    notes: { type: String, default: '' },
    receiptUrl: { type: String, default: '' },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true }
);

const SubscriptionSchema = new Schema(
  {
    businessId: { type: Schema.Types.ObjectId, ref: 'Business', required: true, unique: true },
    plan: { type: String, enum: ['free'], default: 'free' },
    status: { type: String, enum: ['active'], default: 'active' },
    provider: { type: String, enum: ['none'], default: 'none' },
    monthlyInvoiceLimit: { type: Number, default: -1 },
    customerLimit: { type: Number, default: -1 },
    aiMonthlyLimit: { type: Number, default: -1 },
    currentPeriodEnd: { type: String },
  },
  { timestamps: true }
);

const AuditLogSchema = new Schema(
  {
    businessId: { type: Schema.Types.ObjectId, ref: 'Business', required: true, index: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    action: { type: String, required: true },
    entityType: { type: String, required: true },
    entityId: { type: String, required: true },
    details: { type: Schema.Types.Mixed, default: {} },
  },
  { timestamps: true }
);

const AIUsageSchema = new Schema(
  {
    businessId: { type: Schema.Types.ObjectId, ref: 'Business', required: true, index: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    monthKey: { type: String, required: true, index: true },
    feature: { type: String, required: true },
    tokensEstimate: { type: Number, default: 0 },
  },
  { timestamps: true }
);

export const UserModel = mongoose.models.User || mongoose.model('User', UserSchema);
export const BusinessModel = mongoose.models.Business || mongoose.model('Business', BusinessSchema);
export const CustomerModel = mongoose.models.Customer || mongoose.model('Customer', CustomerSchema);
export const ProductModel = mongoose.models.Product || mongoose.model('Product', ProductSchema);
export const InvoiceModel = mongoose.models.Invoice || mongoose.model('Invoice', InvoiceSchema);
export const PaymentModel = mongoose.models.Payment || mongoose.model('Payment', PaymentSchema);
export const ExpenseModel = mongoose.models.Expense || mongoose.model('Expense', ExpenseSchema);
export const SubscriptionModel = mongoose.models.Subscription || mongoose.model('Subscription', SubscriptionSchema);
export const AuditLogModel = mongoose.models.AuditLog || mongoose.model('AuditLog', AuditLogSchema);
export const AIUsageModel = mongoose.models.AIUsage || mongoose.model('AIUsage', AIUsageSchema);
