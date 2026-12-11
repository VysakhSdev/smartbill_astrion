import PDFDocument from 'pdfkit';
import type { InvoiceRecord } from './repository.ts';
import { formatMoney } from '../../shared/invoiceMath.ts';

function pdfSafeMoney(minor: number, currency: string, locale?: string): string {
  // PDFKit standard Helvetica lacks the Unicode ₹ glyph; render 'INR ' or 'Rs.' cleanly if ₹ is present
  const formatted = formatMoney(minor, currency, locale);
  return formatted.replace(/\u20B9/g, 'INR ').replace(/\u00A0/g, ' ');
}

export function generateInvoicePdfBuffer(invoice: InvoiceRecord): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: 48, bufferPages: true });
    const chunks: Buffer[] = [];
    doc.on('data', (chunk) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', (err) => reject(err));

    const biz = invoice.businessSnapshot;
    const cust = invoice.customerSnapshot;
    const pageWidth = doc.page.width - 96; // margins 48 each side

    // Header band
    doc
      .font('Helvetica-Bold')
      .fontSize(20)
      .fillColor('#172554')
      .text(biz.businessName || 'SmartBill Business', 48, 48);

    doc
      .font('Helvetica')
      .fontSize(9.5)
      .fillColor('#4B5563');

    let bizY = 74;
    const bizAddr = [
      biz.address?.street,
      [biz.address?.city, biz.address?.state, biz.address?.postalCode].filter(Boolean).join(', '),
      biz.address?.country,
    ].filter(Boolean);
    for (const line of bizAddr) {
      doc.text(line, 48, bizY, { width: 260 });
      bizY += 13;
    }
    if (biz.email) {
      doc.text(biz.email, 48, bizY);
      bizY += 13;
    }
    if (biz.phone) {
      doc.text(biz.phone, 48, bizY);
      bizY += 13;
    }
    if (biz.taxSettings?.taxRegistrationNumber) {
      doc.text(`${biz.taxSettings.taxName || 'Tax ID'}: ${biz.taxSettings.taxRegistrationNumber}`, 48, bizY);
      bizY += 13;
    }

    // Right side Invoice title & metadata
    doc
      .font('Helvetica-Bold')
      .fontSize(22)
      .fillColor('#2563EB')
      .text('INVOICE', 330, 48, { width: pageWidth - 282, align: 'right' });

    doc
      .font('Helvetica-Bold')
      .fontSize(11)
      .fillColor('#111827')
      .text(invoice.invoiceNumber, 330, 76, { width: pageWidth - 282, align: 'right' });

    const statusText =
      invoice.status === 'cancelled'
        ? 'CANCELLED'
        : invoice.status === 'draft'
          ? 'DRAFT'
          : invoice.paymentStatus.toUpperCase();

    doc
      .font('Helvetica-Bold')
      .fontSize(9)
      .fillColor(
        statusText === 'PAID'
          ? '#16A34A'
          : statusText === 'OVERDUE' || statusText === 'CANCELLED'
            ? '#DC2626'
            : '#D97706'
      )
      .text(`Status: ${statusText}`, 330, 94, { width: pageWidth - 282, align: 'right' });

    doc
      .font('Helvetica')
      .fontSize(9.5)
      .fillColor('#4B5563')
      .text(`Issue Date: ${invoice.issueDate}`, 330, 114, { width: pageWidth - 282, align: 'right' })
      .text(`Due Date: ${invoice.dueDate}`, 330, 128, { width: pageWidth - 282, align: 'right' })
      .text(`Terms: ${invoice.paymentTerms}`, 330, 142, { width: pageWidth - 282, align: 'right' });

    const dividerY = Math.max(bizY + 14, 168);
    doc
      .strokeColor('#E5E7EB')
      .lineWidth(1)
      .moveTo(48, dividerY)
      .lineTo(48 + pageWidth, dividerY)
      .stroke();

    // Bill To section
    let y = dividerY + 18;
    doc.font('Helvetica-Bold').fontSize(9).fillColor('#6B7280').text('BILL TO', 48, y);
    y += 15;
    doc.font('Helvetica-Bold').fontSize(11).fillColor('#111827').text(cust.name || 'Customer', 48, y);
    y += 15;
    doc.font('Helvetica').fontSize(9.5).fillColor('#374151');
    if (cust.company) {
      doc.text(cust.company, 48, y);
      y += 13;
    }
    const custAddr = [
      cust.address?.street,
      [cust.address?.city, cust.address?.state, cust.address?.postalCode].filter(Boolean).join(', '),
      cust.address?.country,
    ].filter(Boolean);
    for (const line of custAddr) {
      doc.text(line, 48, y);
      y += 13;
    }
    if (cust.email) {
      doc.text(cust.email, 48, y);
      y += 13;
    }
    if (cust.taxNumber) {
      doc.text(`Tax ID: ${cust.taxNumber}`, 48, y);
      y += 13;
    }

    y += 18;

    // Table header
    const drawTableHeader = (topY: number) => {
      doc.rect(48, topY, pageWidth, 24).fill('#EFF6FF');
      doc.font('Helvetica-Bold').fontSize(8.5).fillColor('#172554');
      doc.text('ITEM & DESCRIPTION', 56, topY + 8, { width: 210 });
      doc.text('QTY', 270, topY + 8, { width: 42, align: 'right' });
      doc.text('PRICE', 316, topY + 8, { width: 72, align: 'right' });
      doc.text('TAX', 392, topY + 8, { width: 48, align: 'right' });
      doc.text('TOTAL', 444, topY + 8, { width: 95, align: 'right' });
      return topY + 30;
    };

    y = drawTableHeader(y);

    for (const item of invoice.items) {
      const descHeight = item.description
        ? doc.heightOfString(item.description, { width: 210 })
        : 0;
      const rowHeight = Math.max(26, 18 + descHeight + 8);

      if (y + rowHeight > doc.page.height - 140) {
        doc.addPage();
        y = drawTableHeader(48);
      }

      doc.font('Helvetica-Bold').fontSize(9.5).fillColor('#111827');
      doc.text(item.name, 56, y, { width: 210 });
      if (item.description) {
        doc.font('Helvetica').fontSize(8.5).fillColor('#6B7280');
        doc.text(item.description, 56, y + 13, { width: 210 });
      }

      doc.font('Helvetica').fontSize(9.5).fillColor('#111827');
      doc.text(`${item.quantity}`, 270, y, { width: 42, align: 'right' });
      doc.text(pdfSafeMoney(item.unitPriceMinor, invoice.currency, biz.locale), 316, y, {
        width: 72,
        align: 'right',
      });
      doc.text(`${item.taxRate}%`, 392, y, { width: 48, align: 'right' });
      doc.font('Helvetica-Bold').text(
        pdfSafeMoney(item.lineTotalMinor, invoice.currency, biz.locale),
        444,
        y,
        { width: 95, align: 'right' }
      );

      y += rowHeight;
      doc
        .strokeColor('#F3F4F6')
        .lineWidth(0.75)
        .moveTo(48, y - 4)
        .lineTo(48 + pageWidth, y - 4)
        .stroke();
    }

    if (y + 160 > doc.page.height - 60) {
      doc.addPage();
      y = 48;
    }

    y += 14;
    const summaryX = 330;
    const labelW = 110;
    const valW = 100;

    const addSummaryRow = (label: string, val: string, bold = false, color = '#111827') => {
      doc.font(bold ? 'Helvetica-Bold' : 'Helvetica').fontSize(bold ? 10.5 : 9.5).fillColor(color);
      doc.text(label, summaryX, y, { width: labelW, align: 'left' });
      doc.text(val, summaryX + labelW, y, { width: valW, align: 'right' });
      y += bold ? 18 : 15;
    };

    addSummaryRow('Subtotal', pdfSafeMoney(invoice.subtotalMinor, invoice.currency, biz.locale));
    if (invoice.discountMinor > 0) {
      addSummaryRow('Discount', `-${pdfSafeMoney(invoice.discountMinor, invoice.currency, biz.locale)}`, false, '#16A34A');
    }
    addSummaryRow(`${biz.taxSettings?.taxName || 'Tax'}`, pdfSafeMoney(invoice.taxTotalMinor, invoice.currency, biz.locale));

    doc
      .strokeColor('#E5E7EB')
      .lineWidth(1)
      .moveTo(summaryX, y - 2)
      .lineTo(48 + pageWidth, y - 2)
      .stroke();
    y += 6;

    addSummaryRow('Grand Total', pdfSafeMoney(invoice.totalMinor, invoice.currency, biz.locale), true, '#172554');
    addSummaryRow('Amount Paid', pdfSafeMoney(invoice.paidMinor, invoice.currency, biz.locale), false, '#16A34A');
    addSummaryRow(
      'Balance Due',
      pdfSafeMoney(invoice.balanceMinor, invoice.currency, biz.locale),
      true,
      invoice.balanceMinor > 0 ? '#DC2626' : '#16A34A'
    );

    // Notes & Terms
    let notesY = y + 20;
    if (invoice.paymentInstructions || invoice.notes || invoice.terms) {
      if (notesY > doc.page.height - 120) {
        doc.addPage();
        notesY = 48;
      }
      if (invoice.paymentInstructions) {
        doc.font('Helvetica-Bold').fontSize(9).fillColor('#172554').text('Payment Instructions', 48, notesY);
        notesY += 13;
        doc.font('Helvetica').fontSize(9).fillColor('#4B5563').text(invoice.paymentInstructions, 48, notesY, { width: pageWidth });
        notesY += doc.heightOfString(invoice.paymentInstructions, { width: pageWidth }) + 12;
      }
      if (invoice.notes) {
        doc.font('Helvetica-Bold').fontSize(9).fillColor('#172554').text('Notes', 48, notesY);
        notesY += 13;
        doc.font('Helvetica').fontSize(9).fillColor('#4B5563').text(invoice.notes, 48, notesY, { width: pageWidth });
        notesY += doc.heightOfString(invoice.notes, { width: pageWidth }) + 12;
      }
      if (invoice.terms) {
        doc.font('Helvetica-Bold').fontSize(9).fillColor('#172554').text('Terms & Conditions', 48, notesY);
        notesY += 13;
        doc.font('Helvetica').fontSize(9).fillColor('#4B5563').text(invoice.terms, 48, notesY, { width: pageWidth });
      }
    }

    doc.end();
  });
}
