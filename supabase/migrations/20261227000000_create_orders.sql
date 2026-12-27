create table public.orders (
  request_id uuid primary key,
  organization_name text not null
    check (char_length(trim(organization_name)) between 1 and 100),
  pickup_date date not null,
  contact text not null
    check (char_length(trim(contact)) between 1 and 120),
  items jsonb not null
    check (
      case
        when jsonb_typeof(items) = 'array' then jsonb_array_length(items) <= 13
        else false
      end
    ),
  additional_items text not null default ''
    check (char_length(additional_items) <= 400),
  pickup_notes text not null default ''
    check (char_length(pickup_notes) <= 400),
  email_status text not null default 'prepared'
    check (email_status = 'prepared'),
  created_at timestamptz not null default now()
);

alter table public.orders enable row level security;

revoke all on table public.orders from public, anon, authenticated;
grant insert (
  request_id,
  organization_name,
  pickup_date,
  contact,
  items,
  additional_items,
  pickup_notes
) on table public.orders to anon;

create policy "Allow anonymous order inserts"
on public.orders
for insert
to anon
with check (email_status = 'prepared');

notify pgrst, 'reload schema';
