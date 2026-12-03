import { Injectable, Logger } from '@nestjs/common';
import { v4 as uuidv4 } from 'uuid';
import { DataStore, PaymentMode } from '../../database/data-store';

@Injectable()
export class SettlementsService {
  private readonly logger = new Logger(SettlementsService.name);
  private store = DataStore.getInstance();

  /**
   * Settles completed booking into partner ledger and generates customer invoice
   */
  processBookingCompletion(booking: any) {
    const totalFare = Number(booking.totalAmount);
    const partner = this.store.fleetPartners[0]; // Partner for driver
    const commissionPercent = Number(partner?.commissionRate || 15.0);

    const platformCommission = parseFloat(
      ((totalFare * commissionPercent) / 100).toFixed(2),
    );
    const partnerNetEarning = parseFloat(
      (totalFare - platformCommission).toFixed(2),
    );

    this.logger.log(
      `Settling booking #${booking.bookingNumber}: Total ₹${totalFare}, Commission ₹${platformCommission}, Partner Net ₹${partnerNetEarning}`,
    );

    // 1. Credit trip earning to partner
    this.store.partnerLedger.push({
      id: uuidv4(),
      partnerId: partner.id,
      bookingId: booking.id,
      type: 'TRIP_EARNING',
      direction: 'CREDIT',
      amount: totalFare,
      reference: `Trip fare credit for #${booking.bookingNumber}`,
      idempotencyKey: `earning_${booking.id}`,
      createdAt: new Date(),
    });

    // 2. Debit platform commission from partner
    this.store.partnerLedger.push({
      id: uuidv4(),
      partnerId: partner.id,
      bookingId: booking.id,
      type: 'PLATFORM_COMMISSION',
      direction: 'DEBIT',
      amount: platformCommission,
      reference: `Platform commission (15%) for #${booking.bookingNumber}`,
      idempotencyKey: `commission_${booking.id}`,
      createdAt: new Date(),
    });

    // 3. If COD, debit full fare because driver physically received and holds the cash
    if (booking.paymentMode === PaymentMode.COD) {
      this.store.partnerLedger.push({
        id: uuidv4(),
        partnerId: partner.id,
        bookingId: booking.id,
        type: 'COD_COLLECTION',
        direction: 'DEBIT',
        amount: totalFare,
        reference: `Cash collected by driver on doorstep for #${booking.bookingNumber}`,
        idempotencyKey: `cod_${booking.id}`,
        createdAt: new Date(),
      });
    }

    // 4. Generate GST Invoice
    const invoiceNumber = `INV-${new Date().getFullYear()}-${Math.floor(
      100000 + Math.random() * 900000,
    )}`;
    const taxRate = 5.0;
    const subtotal = parseFloat(
      (totalFare / (1 + taxRate / 100)).toFixed(2),
    );
    const taxAmount = parseFloat((totalFare - subtotal).toFixed(2));

    const invoice = {
      id: uuidv4(),
      bookingId: booking.id,
      invoiceNumber,
      subtotal,
      taxAmount,
      total: totalFare,
      issuedAt: new Date(),
      pdfUrl: `/api/v1/bookings/${booking.id}/invoice/download`,
    };

    this.store.invoices.set(booking.id, invoice);
    booking.invoice = invoice;

    return {
      partnerNetEarning,
      platformCommission,
      invoice,
    };
  }

  getPartnerSummary(partnerId?: string) {
    const partner = partnerId
      ? this.store.fleetPartners.find((p) => p.id === partnerId)
      : this.store.fleetPartners[0];

    if (!partner) return { totalEarnings: 0, balance: 0, entries: [] };

    const entries = this.store.partnerLedger.filter(
      (e) => e.partnerId === partner.id,
    );

    let credits = 0;
    let debits = 0;

    for (const e of entries) {
      if (e.direction === 'CREDIT') credits += Number(e.amount);
      if (e.direction === 'DEBIT') debits += Number(e.amount);
    }

    return {
      partnerId: partner.id,
      legalName: partner.legalName,
      displayName: partner.displayName,
      commissionRate: partner.commissionRate,
      totalCredits: parseFloat(credits.toFixed(2)),
      totalDebits: parseFloat(debits.toFixed(2)),
      netPayableBalance: parseFloat((credits - debits).toFixed(2)),
      entries: entries.reverse(),
    };
  }
}

