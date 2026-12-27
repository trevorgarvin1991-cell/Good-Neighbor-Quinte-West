create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create table private.form_rate_limit_secret (
  singleton boolean primary key default true check (singleton),
  secret uuid not null
);

insert into private.form_rate_limit_secret (singleton, secret)
values (true, pg_catalog.gen_random_uuid())
on conflict (singleton) do nothing;

create table private.form_rate_limit_state (
  endpoint text not null
    check (endpoint in ('orders', 'volunteer_applications')),
  client_hash text not null,
  window_started_at timestamptz not null,
  request_count integer not null check (request_count > 0),
  primary key (endpoint, client_hash)
);

revoke all on table private.form_rate_limit_secret from public, anon, authenticated;
revoke all on table private.form_rate_limit_state from public, anon, authenticated;

create or replace function private.enforce_public_form_rate_limit()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, private
as $function$
declare
  v_request_claims text;
  v_request_headers jsonb;
  v_forwarded_parts text[];
  v_client_ip text;
  v_client_hash text;
  v_secret_value uuid;
  v_endpoint_name text := tg_argv[0];
  v_request_limit integer;
  v_window_started timestamptz;
  v_request_count integer;
  v_request_time timestamptz := clock_timestamp();
begin
  v_request_claims := nullif(current_setting('request.jwt.claims', true), '');
  if v_request_claims is null
    or coalesce(v_request_claims::jsonb ->> 'role', '') <> 'anon' then
    return new;
  end if;

  if v_endpoint_name = 'orders' then
    v_request_limit := 20;
  elsif v_endpoint_name = 'volunteer_applications' then
    v_request_limit := 5;
  else
    raise exception 'Unsupported public form rate-limit endpoint.';
  end if;

  v_request_headers := coalesce(
    nullif(current_setting('request.headers', true), '')::jsonb,
    '{}'::jsonb
  );
  if nullif(btrim(v_request_headers ->> 'x-forwarded-for'), '') is not null then
    v_forwarded_parts := string_to_array(v_request_headers ->> 'x-forwarded-for', ',');
    v_client_ip := nullif(
      btrim(v_forwarded_parts[array_upper(v_forwarded_parts, 1)]),
      ''
    );
  end if;
  if v_client_ip is null then
    raise sqlstate 'PT503'
      using message = 'Client network could not be identified for rate limiting.';
  end if;

  begin
    v_client_ip := host(v_client_ip::inet);
  exception
    when invalid_text_representation then
      raise sqlstate 'PT503'
        using message = 'Client network could not be identified for rate limiting.';
  end;

  select secret
  into strict v_secret_value
  from private.form_rate_limit_secret
  where singleton;

  v_client_hash := md5(v_secret_value::text || ':' || v_client_ip);

  perform pg_advisory_xact_lock(
    hashtextextended(v_endpoint_name || ':' || v_client_hash, 0)
  );

  select form_rate_limit_state.window_started_at, form_rate_limit_state.request_count
  into v_window_started, v_request_count
  from private.form_rate_limit_state
  where form_rate_limit_state.endpoint = v_endpoint_name
    and form_rate_limit_state.client_hash = v_client_hash
  for update;

  if not found then
    insert into private.form_rate_limit_state (
      endpoint,
      client_hash,
      window_started_at,
      request_count
    )
    values (v_endpoint_name, v_client_hash, v_request_time, 1);
    return new;
  end if;

  if v_window_started <= v_request_time - interval '1 hour' then
    update private.form_rate_limit_state
    set window_started_at = v_request_time,
        request_count = 1
    where form_rate_limit_state.endpoint = v_endpoint_name
      and form_rate_limit_state.client_hash = v_client_hash;
    return new;
  end if;

  if v_request_count >= v_request_limit then
    raise sqlstate 'PT429'
      using message = 'Hourly form submission limit exceeded. Please try again later.';
  end if;

  update private.form_rate_limit_state
  set request_count = v_request_count + 1
  where form_rate_limit_state.endpoint = v_endpoint_name
    and form_rate_limit_state.client_hash = v_client_hash;

  return new;
end;
$function$;

revoke all on function private.enforce_public_form_rate_limit() from public, anon, authenticated;

drop trigger if exists orders_rate_limit_insert on public.orders;
create trigger orders_rate_limit_insert
before insert on public.orders
for each row
execute function private.enforce_public_form_rate_limit('orders');

drop trigger if exists volunteer_applications_rate_limit_insert
on public.volunteer_applications;
create trigger volunteer_applications_rate_limit_insert
before insert on public.volunteer_applications
for each row
execute function private.enforce_public_form_rate_limit('volunteer_applications');

do $do$
declare
  existing_job record;
begin
  for existing_job in
    select jobid
    from cron.job
    where jobname = 'cleanup-public-form-rate-limit-state'
  loop
    perform cron.unschedule(existing_job.jobid);
  end loop;

  perform cron.schedule(
    'cleanup-public-form-rate-limit-state',
    '*/10 * * * *',
    $job$delete from private.form_rate_limit_state
         where window_started_at <= now() - interval '1 hour';$job$
  );
end;
$do$;
