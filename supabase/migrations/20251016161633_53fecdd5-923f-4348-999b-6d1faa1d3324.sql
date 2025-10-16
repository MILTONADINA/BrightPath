-- Create messages table for internal communication
CREATE TABLE public.messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  sender_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  recipient_ids UUID[] NOT NULL,
  subject TEXT NOT NULL,
  body TEXT NOT NULL,
  priority TEXT NOT NULL DEFAULT 'normal' CHECK (priority IN ('low', 'normal', 'high')),
  read BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;

-- Users can view messages they sent
CREATE POLICY "Users view sent messages"
ON public.messages
FOR SELECT
USING (sender_id = auth.uid());

-- Users can view messages sent to them
CREATE POLICY "Users view received messages"
ON public.messages
FOR SELECT
USING (auth.uid() = ANY(recipient_ids));

-- Users can send messages
CREATE POLICY "Users send messages"
ON public.messages
FOR INSERT
WITH CHECK (sender_id = auth.uid() AND tenant_id = get_user_tenant(auth.uid()));

-- Add updated_at trigger
CREATE TRIGGER update_messages_updated_at
BEFORE UPDATE ON public.messages
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();