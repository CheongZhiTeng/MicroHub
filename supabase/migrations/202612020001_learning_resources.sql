create table public.learning_resources (
  id uuid primary key,
  group_id uuid references public.club_groups(id),
  author_id uuid not null references public.profiles(id),
  title text not null check (char_length(title) between 1 and 160),
  description text not null check (char_length(description) <= 2000),
  url text check (char_length(url) <= 2048 and strpos(url, chr(92)) = 0
    and url ~* '^https://[a-z0-9][a-z0-9.-]*(:[0-9]{1,5})?([/?#][^[:space:][:cntrl:]]*)?$'),
  filename text,
  file_bytes bytea,
  revision integer not null default 1,
  updated_at timestamptz not null default clock_timestamp(),
  withdrawn boolean not null default false,
  check (
    case when withdrawn then url is null and filename is null and file_bytes is null
    when url is not null then filename is null and file_bytes is null
    else filename is not null and file_bytes is not null
      and char_length(filename) between 1 and 180
      and filename !~ '[[:cntrl:]/]' and strpos(filename, chr(92)) = 0
      and filename ~* '\.(pdf|png|jpe?g|txt)$'
      and octet_length(file_bytes) between 1 and 5242880
    end
  )
);
alter table public.learning_resources enable row level security;
revoke all on public.learning_resources from public, anon, authenticated;
create index learning_resources_recent on public.learning_resources(updated_at desc, id desc)
  where not withdrawn;

create function public.resource_can_read(p_group uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select public.is_member() and (p_group is null or exists (
    select from public.club_groups g where g.id = p_group and g.state = 'active'
    and (public.is_super_admin() or g.teacher_id = auth.uid() or exists (
      select from public.group_students s
      where s.group_id = g.id and s.user_id = auth.uid()
    ))
  ));
$$;

create function public.resource_library(p_search text, p_page integer, p_id uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  with page as (
    select r.id, r.group_id, g.name as group_name, r.title, r.description,
      r.url, r.filename, r.revision, r.updated_at,
      public.announcement_can_publish(r.group_id) as can_manage
    from public.learning_resources r
    left join public.club_groups g on g.id = r.group_id
    where not r.withdrawn and public.resource_can_read(r.group_id)
      and (p_id is null or r.id = p_id)
      and (p_id is not null or strpos(
        lower(r.title || ' ' || r.description || ' ' || coalesce(r.filename, '')),
        lower(left(btrim(coalesce(p_search, '')), 120))
      ) > 0)
    order by r.updated_at desc, r.id desc
    limit 21 offset case when p_id is null then greatest(p_page, 0)::bigint * 20 else 0 end
  )
  select jsonb_build_object(
    'items', coalesce((select jsonb_agg(to_jsonb(p) order by p.updated_at desc, p.id desc) from page p), '[]'::jsonb),
    'can_publish_club', public.announcement_can_publish(null),
    'groups', coalesce((select jsonb_agg(jsonb_build_object('id', g.id, 'name', g.name) order by g.name, g.id)
      from public.club_groups g where public.announcement_can_publish(g.id)), '[]'::jsonb)
  );
$$;

-- Read through the current account on every request. No transferable file URL.
create function public.resource_download(p_id uuid, p_revision integer)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('filename', r.filename, 'base64', encode(r.file_bytes, 'base64'))
  from public.learning_resources r
  where r.id = p_id and r.revision = p_revision and not r.withdrawn
    and r.file_bytes is not null and public.resource_can_read(r.group_id);
$$;

create function public.resource_save(
  p_id uuid, p_revision integer, p_group uuid, p_title text, p_description text,
  p_url text, p_filename text, p_file text
) returns uuid language plpgsql security definer set search_path = '' as $$
declare
  current_row public.learning_resources;
  next_file bytea;
  next_name text := nullif(btrim(p_filename), '');
  next_url text := nullif(btrim(p_url), '');
  next_title text := btrim(p_title);
  next_description text := btrim(coalesce(p_description, ''));
begin
  perform pg_advisory_xact_lock_shared(245619, 1);
  if not public.announcement_can_publish(p_group) then
    raise exception 'Active teach access required' using errcode = '42501';
  end if;
  if p_file is not null then
    if length(p_file) > 6990508 then raise exception 'Resource files must be 5 MB or smaller.'; end if;
    next_file := decode(p_file, 'base64');
  end if;

  -- A client-generated ID lets a publish retry find the committed row.
  if p_revision = 0 then
    insert into public.learning_resources(id, group_id, author_id, title, description, url, filename, file_bytes)
    values (p_id, p_group, auth.uid(), next_title, next_description, next_url, next_name, next_file)
    on conflict (id) do nothing;
    if found then
      insert into public.audit_logs(actor_id, action, target_id, details)
      values (auth.uid(), 'resource.publish', p_id, jsonb_build_object('group_id', p_group));
      return p_id;
    end if;
  end if;

  select * into current_row from public.learning_resources where id = p_id for update;
  if not found or current_row.withdrawn or not public.announcement_can_publish(current_row.group_id) then
    raise exception 'Resource unavailable.' using errcode = '42501';
  end if;
  if p_revision > 0 and next_url is null and next_name is null and p_file is null then
    next_name := current_row.filename;
    next_file := current_row.file_bytes;
  end if;
  if current_row.revision = p_revision + 1
    and (p_revision > 0 or current_row.author_id = auth.uid())
    and current_row.group_id is not distinct from p_group
    and current_row.title is not distinct from next_title
    and current_row.description = next_description
    and current_row.url is not distinct from next_url
    and current_row.filename is not distinct from next_name
    and current_row.file_bytes is not distinct from next_file
  then return p_id;
  end if;
  if p_revision is distinct from current_row.revision then
    raise exception 'Resource changed. Refresh and try again.' using errcode = '40001';
  end if;

  update public.learning_resources set
    group_id = p_group, title = next_title, description = next_description, url = next_url,
    filename = next_name, file_bytes = next_file, revision = revision + 1, updated_at = clock_timestamp()
  where id = p_id;
  insert into public.audit_logs(actor_id, action, target_id, details)
  values (auth.uid(), 'resource.edit', p_id, jsonb_build_object('group_id', p_group));
  return p_id;
end $$;

create function public.resource_withdraw(p_id uuid, p_revision integer)
returns void language plpgsql security definer set search_path = '' as $$
declare current_row public.learning_resources;
begin
  perform pg_advisory_xact_lock_shared(245619, 1);
  select * into current_row from public.learning_resources where id = p_id for update;
  if not found or not public.announcement_can_publish(current_row.group_id) then
    raise exception 'Resource unavailable.' using errcode = '42501';
  end if;
  if current_row.withdrawn and current_row.revision = p_revision + 1 then return; end if;
  if current_row.withdrawn or p_revision is distinct from current_row.revision then
    raise exception 'Resource changed. Refresh and try again.' using errcode = '40001';
  end if;
  update public.learning_resources set withdrawn = true, url = null, filename = null, file_bytes = null,
    revision = revision + 1, updated_at = clock_timestamp() where id = p_id;
  insert into public.audit_logs(actor_id, action, target_id, details)
  values (auth.uid(), 'resource.withdraw', p_id, jsonb_build_object('group_id', current_row.group_id));
end $$;

revoke all on function public.resource_can_read(uuid), public.resource_library(text, integer, uuid),
  public.resource_download(uuid, integer), public.resource_save(uuid, integer, uuid, text, text, text, text, text),
  public.resource_withdraw(uuid, integer) from public, anon, authenticated;
grant execute on function public.resource_library(text, integer, uuid), public.resource_download(uuid, integer),
  public.resource_save(uuid, integer, uuid, text, text, text, text, text), public.resource_withdraw(uuid, integer)
  to authenticated;
