-- Phase 8.2: Add metadata to user_invitations for department tracking

-- Add metadata column to store additional invitation data (like departments)
ALTER TABLE public.user_invitations 
ADD COLUMN IF NOT EXISTS metadata JSONB DEFAULT '{}'::jsonb;

-- Add comment for documentation
COMMENT ON COLUMN public.user_invitations.metadata IS 
'Stores additional invitation metadata like department_ids: {"department_ids": ["uuid1", "uuid2"]}';

-- Create index for metadata queries
CREATE INDEX IF NOT EXISTS idx_user_invitations_metadata 
ON public.user_invitations USING gin(metadata);