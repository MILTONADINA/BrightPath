-- Batch 13: Add extensive missing columns (Part 2) - Financial tables

-- Add more invoice columns
ALTER TABLE public.invoices
ADD COLUMN IF NOT EXISTS invoice_template_id UUID,
ADD COLUMN IF NOT EXISTS payment_instructions TEXT,
ADD COLUMN IF NOT EXISTS early_payment_discount DECIMAL(10,2),
ADD COLUMN IF NOT EXISTS late_payment_penalty DECIMAL(10,2),
ADD COLUMN IF NOT EXISTS reminded_count INTEGER DEFAULT 0,
ADD COLUMN IF NOT EXISTS last_reminded_at TIMESTAMPTZ,
ADD COLUMN IF NOT EXISTS exported BOOLEAN DEFAULT false,
ADD COLUMN IF NOT EXISTS exported_at TIMESTAMPTZ,
ADD COLUMN IF NOT EXISTS exported_by UUID;

-- Add more payment columns
ALTER TABLE public.payments
ADD COLUMN IF NOT EXISTS payer_name TEXT,
ADD COLUMN IF NOT EXISTS payer_email TEXT,
ADD COLUMN IF NOT EXISTS payer_phone TEXT,
ADD COLUMN IF NOT EXISTS payment_gateway TEXT,
ADD COLUMN IF NOT EXISTS gateway_transaction_id TEXT,
ADD COLUMN IF NOT EXISTS gateway_fee DECIMAL(10,2),
ADD COLUMN IF NOT EXISTS exchange_rate DECIMAL(10,4),
ADD COLUMN IF NOT EXISTS original_amount DECIMAL(10,2),
ADD COLUMN IF NOT EXISTS original_currency TEXT,
ADD COLUMN IF NOT EXISTS refunded BOOLEAN DEFAULT false,
ADD COLUMN IF NOT EXISTS refund_amount DECIMAL(10,2),
ADD COLUMN IF NOT EXISTS refund_reason TEXT,
ADD COLUMN IF NOT EXISTS refunded_at TIMESTAMPTZ;

-- Add more receipt columns
ALTER TABLE public.receipts
ADD COLUMN IF NOT EXISTS template_id UUID,
ADD COLUMN IF NOT EXISTS qr_code_url TEXT,
ADD COLUMN IF NOT EXISTS barcode TEXT,
ADD COLUMN IF NOT EXISTS digital_signature TEXT,
ADD COLUMN IF NOT EXISTS download_count INTEGER DEFAULT 0,
ADD COLUMN IF NOT EXISTS last_downloaded_at TIMESTAMPTZ;

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_invoices_invoice_template ON public.invoices(invoice_template_id);
CREATE INDEX IF NOT EXISTS idx_invoices_exported ON public.invoices(exported);
CREATE INDEX IF NOT EXISTS idx_payments_gateway_transaction_id ON public.payments(gateway_transaction_id);
CREATE INDEX IF NOT EXISTS idx_payments_refunded ON public.payments(refunded);
CREATE INDEX IF NOT EXISTS idx_receipts_template_id ON public.receipts(template_id);