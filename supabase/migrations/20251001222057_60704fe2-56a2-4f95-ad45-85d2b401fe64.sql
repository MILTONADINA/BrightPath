-- Library Management Tables
CREATE TABLE IF NOT EXISTS public.library_books (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  school_id UUID NOT NULL,
  isbn TEXT,
  title TEXT NOT NULL,
  author TEXT NOT NULL,
  publisher TEXT,
  publication_year INTEGER,
  category TEXT NOT NULL,
  total_copies INTEGER NOT NULL DEFAULT 1,
  available_copies INTEGER NOT NULL DEFAULT 1,
  location TEXT,
  description TEXT,
  cover_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.library_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  book_id UUID NOT NULL REFERENCES public.library_books(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  issued_by UUID REFERENCES public.profiles(id),
  returned_by UUID REFERENCES public.profiles(id),
  issue_date TIMESTAMPTZ NOT NULL DEFAULT now(),
  due_date TIMESTAMPTZ NOT NULL,
  return_date TIMESTAMPTZ,
  status TEXT NOT NULL DEFAULT 'issued' CHECK (status IN ('issued', 'returned', 'overdue', 'lost')),
  fine_amount NUMERIC(10,2) DEFAULT 0,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.library_books ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.library_transactions ENABLE ROW LEVEL SECURITY;

-- RLS Policies for library_books
CREATE POLICY "Staff view books" ON public.library_books
  FOR SELECT USING (
    tenant_id = get_user_tenant(auth.uid())
  );

CREATE POLICY "Librarians manage books" ON public.library_books
  FOR ALL USING (
    has_role(auth.uid(), 'admin'::app_role) OR 
    has_role(auth.uid(), 'principal'::app_role)
  );

-- RLS Policies for library_transactions
CREATE POLICY "Staff view transactions" ON public.library_transactions
  FOR SELECT USING (
    tenant_id = get_user_tenant(auth.uid())
  );

CREATE POLICY "Students view own transactions" ON public.library_transactions
  FOR SELECT USING (
    student_id IN (
      SELECT id FROM students WHERE profile_id = auth.uid()
    )
  );

CREATE POLICY "Librarians manage transactions" ON public.library_transactions
  FOR ALL USING (
    has_role(auth.uid(), 'admin'::app_role) OR 
    has_role(auth.uid(), 'principal'::app_role)
  );

-- Indexes for performance
CREATE INDEX idx_library_books_tenant ON public.library_books(tenant_id);
CREATE INDEX idx_library_books_category ON public.library_books(category);
CREATE INDEX idx_library_transactions_book ON public.library_transactions(book_id);
CREATE INDEX idx_library_transactions_student ON public.library_transactions(student_id);
CREATE INDEX idx_library_transactions_status ON public.library_transactions(status);

-- Trigger for updated_at
CREATE TRIGGER update_library_books_updated_at
  BEFORE UPDATE ON public.library_books
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_library_transactions_updated_at
  BEFORE UPDATE ON public.library_transactions
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();