-- Add currency to profiles table
ALTER TABLE public.profiles 
ADD COLUMN IF NOT EXISTS currency TEXT DEFAULT 'KES';

COMMENT ON COLUMN public.profiles.currency IS 'User/tenant default currency code (e.g., KES, USD, GHS)';

-- Add metadata column to invoices table
ALTER TABLE public.invoices 
ADD COLUMN IF NOT EXISTS metadata JSONB DEFAULT '{}'::jsonb;

COMMENT ON COLUMN public.invoices.metadata IS 'Additional invoice metadata including reminder history';

-- Add account_type to bank_accounts table
ALTER TABLE public.bank_accounts 
ADD COLUMN IF NOT EXISTS account_type TEXT DEFAULT 'checking';

COMMENT ON COLUMN public.bank_accounts.account_type IS 'Type of bank account (checking, savings, etc.)';

-- Create payment_method_enum type if not exists
DO $$ BEGIN
    CREATE TYPE payment_method_enum AS ENUM (
        'mpesa',
        'airtel_money', 
        'airtel',
        'mtn_momo',
        'mtn',
        'stripe',
        'card',
        'cash',
        'bank_transfer'
    );
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

-- Add indexes for new columns
CREATE INDEX IF NOT EXISTS idx_profiles_currency ON public.profiles(currency);
CREATE INDEX IF NOT EXISTS idx_invoices_metadata ON public.invoices USING gin(metadata);
CREATE INDEX IF NOT EXISTS idx_bank_accounts_account_type ON public.bank_accounts(account_type);