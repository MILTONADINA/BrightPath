-- =====================================================
-- Migration: Add canonical_username column to user_identity
-- =====================================================
-- Purpose: Add the canonical_username column for case-insensitive
-- username lookups. This column stores the lowercase version of username.
-- =====================================================

-- Add canonical_username column if it doesn't exist
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'user_identity' 
        AND column_name = 'canonical_username'
    ) THEN
        ALTER TABLE user_identity 
        ADD COLUMN canonical_username TEXT;
        
        -- Populate from existing usernames
        UPDATE user_identity 
        SET canonical_username = LOWER(username)
        WHERE canonical_username IS NULL;
        
        -- Create index for fast lookups
        CREATE INDEX IF NOT EXISTS idx_user_identity_canonical_username 
        ON user_identity(canonical_username);
        
        RAISE NOTICE 'Added canonical_username column to user_identity';
    END IF;
END $$;

-- Add last_reauth_at column if missing
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'user_identity' 
        AND column_name = 'last_reauth_at'
    ) THEN
        ALTER TABLE user_identity 
        ADD COLUMN last_reauth_at TIMESTAMPTZ;
        
        RAISE NOTICE 'Added last_reauth_at column to user_identity';
    END IF;
END $$;
