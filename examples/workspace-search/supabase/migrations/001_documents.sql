CREATE EXTENSION IF NOT EXISTS vector WITH SCHEMA public;

CREATE TABLE public.documents (
  id        integer PRIMARY KEY,
  workspace text NOT NULL,
  embedding vector(3) NOT NULL
);

CREATE ROLE search_reader NOLOGIN NOSUPERUSER NOBYPASSRLS;
GRANT USAGE ON SCHEMA public TO search_reader;
GRANT SELECT ON public.documents TO search_reader;

ALTER TABLE public.documents ENABLE ROW LEVEL SECURITY;
CREATE POLICY workspace_read ON public.documents FOR SELECT TO search_reader
  USING (workspace = current_setting('app.workspace', true));
