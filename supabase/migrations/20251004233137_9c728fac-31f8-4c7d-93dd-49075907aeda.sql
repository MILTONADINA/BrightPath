-- Add class teacher specific communication settings
ALTER TABLE public.communication_settings
ADD COLUMN IF NOT EXISTS allow_class_teacher_to_parents BOOLEAN DEFAULT true,
ADD COLUMN IF NOT EXISTS allow_parents_to_class_teacher BOOLEAN DEFAULT true;