/**
 * Email templates and convenience send functions
 */

import { sendEmail } from './index';
import { formatCurrency } from '@/lib/utils';

export const EMAIL_TEMPLATES = {
    WELCOME: (studentName: string, parentName: string, schoolName: string) => ({
        subject: `Welcome to ${schoolName}`,
        html: `
      <!DOCTYPE html>
      <html>
      <head>
        <style>
          body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
          .container { max-width: 600px; margin: 0 auto; padding: 20px; }
          .header { background: #4F46E5; color: white; padding: 20px; text-align: center; }
          .content { padding: 20px; background: #f9fafb; }
          .footer { padding: 20px; text-align: center; font-size: 12px; color: #666; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header"><h1>${schoolName}</h1></div>
          <div class="content">
            <h2>Welcome!</h2>
            <p>Dear ${parentName},</p>
            <p>We are delighted to welcome ${studentName} to ${schoolName}. We look forward to an excellent academic year together.</p>
            <p>You can access the parent portal at: <a href="${window.location.origin}">${window.location.origin}</a></p>
            <p>If you have any questions, please don't hesitate to contact us.</p>
            <p>Best regards,<br>${schoolName} Administration</p>
          </div>
          <div class="footer"><p>&copy; ${new Date().getFullYear()} ${schoolName}. All rights reserved.</p></div>
        </div>
      </body>
      </html>
    `,
    }),

    FEE_INVOICE: (parentName: string, studentName: string, invoiceNumber: string, amount: unknown, currency: string, dueDate: string) => ({
        subject: `Fee Invoice - ${studentName}`,
        html: `
      <!DOCTYPE html>
      <html>
      <body style="font-family: Arial, sans-serif;">
        <div style="max-width: 600px; margin: 0 auto; padding: 20px;">
          <h2>Fee Invoice</h2>
          <p>Dear ${parentName},</p>
          <p>Please find below the fee invoice for ${studentName}:</p>
          <table style="width: 100%; border-collapse: collapse; margin: 20px 0;">
            <tr><td style="padding: 10px; border: 1px solid #ddd;"><strong>Invoice Number:</strong></td><td style="padding: 10px; border: 1px solid #ddd;">${invoiceNumber}</td></tr>
            <tr><td style="padding: 10px; border: 1px solid #ddd;"><strong>Amount Due:</strong></td><td style="padding: 10px; border: 1px solid #ddd;">${formatCurrency(amount, currency)}</td></tr>
            <tr><td style="padding: 10px; border: 1px solid #ddd;"><strong>Due Date:</strong></td><td style="padding: 10px; border: 1px solid #ddd;">${dueDate}</td></tr>
          </table>
          <p>Please make payment before the due date to avoid inconvenience.</p>
          <p>Thank you for your cooperation.</p>
          <p>Best regards,<br>BrightPath School</p>
        </div>
      </body>
      </html>
    `,
    }),

    PAYMENT_RECEIPT: (parentName: string, studentName: string, receiptNumber: string, amount: unknown, currency: string, paymentDate: string) => ({
        subject: `Payment Receipt - ${receiptNumber}`,
        html: `
      <!DOCTYPE html>
      <html>
      <body style="font-family: Arial, sans-serif;">
        <div style="max-width: 600px; margin: 0 auto; padding: 20px;">
          <h2>Payment Receipt</h2>
          <p>Dear ${parentName},</p>
          <p>Thank you for your payment. This is to confirm receipt of:</p>
          <table style="width: 100%; border-collapse: collapse; margin: 20px 0;">
            <tr><td style="padding: 10px; border: 1px solid #ddd;"><strong>Receipt Number:</strong></td><td style="padding: 10px; border: 1px solid #ddd;">${receiptNumber}</td></tr>
            <tr><td style="padding: 10px; border: 1px solid #ddd;"><strong>Student:</strong></td><td style="padding: 10px; border: 1px solid #ddd;">${studentName}</td></tr>
            <tr><td style="padding: 10px; border: 1px solid #ddd;"><strong>Amount Paid:</strong></td><td style="padding: 10px; border: 1px solid #ddd;">${formatCurrency(amount, currency)}</td></tr>
            <tr><td style="padding: 10px; border: 1px solid #ddd;"><strong>Payment Date:</strong></td><td style="padding: 10px; border: 1px solid #ddd;">${paymentDate}</td></tr>
          </table>
          <p>Keep this receipt for your records.</p>
          <p>Best regards,<br>BrightPath School</p>
        </div>
      </body>
      </html>
    `,
    }),

    REPORT_CARD: (parentName: string, studentName: string, term: string, downloadLink: string) => ({
        subject: `Report Card - ${studentName} - ${term}`,
        html: `
      <!DOCTYPE html>
      <html>
      <body style="font-family: Arial, sans-serif;">
        <div style="max-width: 600px; margin: 0 auto; padding: 20px;">
          <h2>Report Card Available</h2>
          <p>Dear ${parentName},</p>
          <p>The report card for ${studentName} for ${term} is now available.</p>
          <p><a href="${downloadLink}" style="display: inline-block; padding: 12px 24px; background: #4F46E5; color: white; text-decoration: none; border-radius: 4px;">Download Report Card</a></p>
          <p>Please review the report and feel free to contact us if you have any questions.</p>
          <p>Best regards,<br>BrightPath School</p>
        </div>
      </body>
      </html>
    `,
    }),
};

export async function sendWelcomeEmail(parentProfileId: string, parentName: string, studentName: string, schoolName: string): Promise<void> {
    const template = EMAIL_TEMPLATES.WELCOME(studentName, parentName, schoolName);
    await sendEmail({ recipientId: parentProfileId, recipientType: 'parent', subject: template.subject, htmlContent: template.html });
}

export async function sendFeeInvoiceEmail(parentProfileId: string, parentName: string, studentName: string, invoiceNumber: string, amount: unknown, currency: string, dueDate: string): Promise<void> {
    const template = EMAIL_TEMPLATES.FEE_INVOICE(parentName, studentName, invoiceNumber, amount, currency, dueDate);
    await sendEmail({ recipientId: parentProfileId, recipientType: 'parent', subject: template.subject, htmlContent: template.html });
}

export async function sendPaymentReceiptEmail(parentProfileId: string, parentName: string, studentName: string, receiptNumber: string, amount: unknown, currency: string, paymentDate: string): Promise<void> {
    const template = EMAIL_TEMPLATES.PAYMENT_RECEIPT(parentName, studentName, receiptNumber, amount, currency, paymentDate);
    await sendEmail({ recipientId: parentProfileId, recipientType: 'parent', subject: template.subject, htmlContent: template.html });
}
