import React, { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { Download, Printer } from 'lucide-react';
import { apiRequest, downloadInvoicePdf } from '../services/api';
import { InvoicePreviewDocument } from '../components/InvoicePreviewDocument';
import { Button, Card } from '../components/ui/Primitives';

export default function SharedInvoicePage() {
  const { token } = useParams();
  const [invoice, setInvoice] = useState<any>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!token) return;
    apiRequest<{ invoice: any }>(`/public/invoices/${token}`)
      .then((res) => setInvoice(res.invoice))
      .catch((err) => setError(err.message || 'Shared invoice not found.'))
      .finally(() => setLoading(false));
  }, [token]);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F5F7FB] flex items-center justify-center p-6">
        <p className="text-sm text-[#6B7280]">Loading invoice...</p>
      </div>
    );
  }

  if (error || !invoice) {
    return (
      <div className="min-h-screen bg-[#F5F7FB] flex items-center justify-center p-6">
        <Card className="p-8 max-w-md text-center">
          <h1 className="font-display text-lg font-bold text-[#172554]">Invoice Unavailable</h1>
          <p className="mt-2 text-sm text-[#6B7280]">{error}</p>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F5F7FB] py-8 px-4">
      <div className="mx-auto max-w-4xl space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 no-print">
          <p className="font-display text-sm font-bold text-[#172554]">
            SmartBill AI · Shared Invoice {invoice.invoiceNumber}
          </p>
          <div className="flex gap-2">
            <Button
              size="sm"
              variant="outline"
              onClick={() => downloadInvoicePdf(invoice.id, invoice.invoiceNumber, token)}
            >
              <Download className="h-4 w-4" />
              Download PDF
            </Button>
            <Button size="sm" variant="outline" onClick={() => window.print()}>
              <Printer className="h-4 w-4" />
              Print
            </Button>
          </div>
        </div>
        <InvoicePreviewDocument invoice={invoice} />
      </div>
    </div>
  );
}
