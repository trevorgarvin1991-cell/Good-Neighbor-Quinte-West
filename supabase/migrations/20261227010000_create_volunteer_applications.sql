create extension if not exists pg_cron;

create table public.volunteer_applications (
  application_id uuid primary key,
  full_name text not null
    check (char_length(trim(full_name)) between 2 and 120),
  address text not null
    check (char_length(trim(address)) between 5 and 250),
  phone text not null
    check (char_length(trim(phone)) between 7 and 30),
  positions jsonb not null
    check (
      case
        when jsonb_typeof(positions) = 'array'
          then jsonb_array_length(positions) between 1 and 5
        else false
      end
    ),
  experience text not null
    check (char_length(trim(experience)) between 1 and 2000),
  availability text not null default ''
    check (char_length(availability) <= 1000),
  signature text not null
    check (char_length(trim(signature)) between 2 and 120),
  signed_date date not null,
  consent boolean not null
    check (consent),
  email_status text not null default 'prepared'
    check (email_status = 'prepared'),
  created_at timestamptz not null default now()
);

create index volunteer_applications_created_at_idx
  on public.volunteer_applications (created_at);

alter table public.volunteer_applications enable row level security;

revoke all on table public.volunteer_applications from public, anon, authenticated;
grant insert (
  application_id,
  full_name,
  address,
  phone,
  positions,
  experience,
  availability,
  signature,
  signed_date,
  consent
) on table public.volunteer_applications to anon;

create policy "Allow anonymous volunteer application inserts"
on public.volunteer_applications
for insert
to anon
with check (consent and email_status = 'prepared');

do $$
declare
  existing_job record;
begin
  for existing_job in
    select jobid
    from cron.job
    where jobname = 'delete-expired-volunteer-applications'
  loop
    perform cron.unschedule(existing_job.jobid);
  end loop;

  perform cron.schedule(
    'delete-expired-volunteer-applications',
    '5 3 * * *',
    $job$delete from public.volunteer_applications where created_at < now() - interval '1 year';$job$
  );
end;
$$;

notify pgrst, 'reload schema';
