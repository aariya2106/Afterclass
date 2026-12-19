alter table public.files
add column extracted_text text;

comment on column public.files.extracted_text is
'Text extracted from an uploaded material for reuse by AfterClass AI';