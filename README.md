# SmartBill AI

**Smart Invoicing. Smarter Business.**

SmartBill AI is a multi-tenant SaaS invoicing and small business management platform built with React, Vite, Tailwind CSS, Express, TypeScript, PDFKit, and the official Google Gen AI SDK (`@google/genai`).

## Key Capabilities

- **Multi-Tenant Business Isolation**: Every user owns an isolated business workspace (`businessId` resolved strictly from the authenticated session on the backend).
- **Split-Screen Invoice Studio**: Edit customer details, catalog line items, discounts, and regional taxes on the left while viewing a live printable invoice preview on the right.
- **Concurrency-Safe Numbering & Minor-Unit Math**: Invoice numbers are allocated inside atomic transactions, and all monetary figures use currency-specific integer minor units (supporting 0, 2, and 3 decimal currencies).
- **PDFKit Invoice Export & Secure Sharing**: Server-generated multi-page PDFs from validated database records plus token-secured public sharing links.
- **Payments, Expenses & Analytics**: Partial and full payment reconciliation with idempotency protection, categorized expense tracking, Recharts visualizations, and CSV exports.
- **Server-Side Gemini AI Assistant**: Read-only AI summaries over authorized business metrics, line-item scope drafting, and payment reminder templates via `@google/genai`.

## Environment Variables

Configure via `.env` or AI Studio **Settings > Secrets**:

- `GEMINI_API_KEY`: Server-side Google Gemini API key.
- `GEMINI_MODEL`: Default `gemini-4-hydrogen`.
- `MONGODB_URI` *(optional)*: MongoDB connection string. When unset, SmartBill AI automatically uses persistent local SQLite (`data/smartbill.db`) with ACID transactions.
- `JWT_SECRET` *(optional)*: Signing secret for HTTP-only session cookies.

## Commands

- `npm run dev` — Start Express API + Vite dev server on port `3000`.
- `npm run build` — Build production client bundle.
- `npm run lint` — TypeScript type check (`tsc --noEmit`).
- `npx --yes tsx --test shared/invoiceMath.test.ts server/services/repository.test.ts` — Run unit & integration tests.
