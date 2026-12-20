-- For [1,0,0], the globally closest result belongs to orange.
-- For [0,1,0], the globally closest result belongs to blue.
INSERT INTO public.documents (id, workspace, embedding) VALUES
  (101, 'blue',   '[0.8,0.6,0]'),
  (102, 'blue',   '[0,1,0]'),
  (201, 'orange', '[1,0,0]'),
  (202, 'orange', '[0.6,0.8,0]');
