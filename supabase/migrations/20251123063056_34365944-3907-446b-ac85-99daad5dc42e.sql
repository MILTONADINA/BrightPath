-- Add missing columns to tables

-- Add broadcast_type to broadcast_logs
ALTER TABLE public.broadcast_logs
ADD COLUMN IF NOT EXISTS broadcast_type TEXT;

-- Add type column to communications (replicate channel info)
ALTER TABLE public.communications
ADD COLUMN IF NOT EXISTS type TEXT;