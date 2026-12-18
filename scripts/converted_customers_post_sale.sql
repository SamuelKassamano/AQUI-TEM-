-- ==============================================================================
-- AQUI TEM ANGOLA — ESQUEMA OPCIONAL DEDICADO: CLIENTES CONVERTIDOS & PÓS-VENDA
-- Nota: O módulo já funciona imediatamente em produção integrado a public.crm_leads
-- e public.crm_settings (RLS administrativo). Este script serve como referência
-- estrutural caso deseje tabelas relacionais dedicadas no futuro.
-- ==============================================================================

CREATE TABLE IF NOT EXISTS public.converted_customers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_key TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  phone TEXT,
  email TEXT,
  city TEXT DEFAULT 'Luanda',
  address TEXT DEFAULT 'Angola',
  sales_rep TEXT DEFAULT 'Equipa Comercial AQUI TEM',
  satisfaction_score SMALLINT CHECK (satisfaction_score BETWEEN 1 AND 5),
  satisfaction_status TEXT DEFAULT 'Aguardando Contacto',
  next_contact_date TIMESTAMPTZ,
  next_contact_note TEXT,
  internal_notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.customer_post_sale_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_key TEXT NOT NULL REFERENCES public.converted_customers(customer_key) ON DELETE CASCADE,
  lead_id UUID REFERENCES public.crm_leads(id) ON DELETE SET NULL,
  log_type TEXT NOT NULL CHECK (log_type IN ('contact', 'complaint', 'assistance', 'opportunity')),
  title TEXT,
  description TEXT,
  status TEXT DEFAULT 'Registado',
  estimated_value NUMERIC(14, 2) DEFAULT 0,
  author TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.converted_customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customer_post_sale_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins manage converted_customers" ON public.converted_customers;
CREATE POLICY "Admins manage converted_customers"
  ON public.converted_customers
  FOR ALL
  TO authenticated
  USING (true)
  WITH CHECK (true);

DROP POLICY IF EXISTS "Admins manage customer_post_sale_logs" ON public.customer_post_sale_logs;
CREATE POLICY "Admins manage customer_post_sale_logs"
  ON public.customer_post_sale_logs
  FOR ALL
  TO authenticated
  USING (true)
  WITH CHECK (true);
