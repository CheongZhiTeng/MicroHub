-- A school mailbox may belong to someone without a six-digit student ID.
alter table public.profiles alter column student_id drop not null;
alter table public.assignment_recipients alter column student_id drop not null;

create or replace function public.enforce_school_identity() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.email is null or new.email !~* '^[^@[:space:][:cntrl:]]+@foonyewsa\.edu\.my$' then
    raise exception 'Only official school email addresses may register' using errcode = '23514';
  end if;
  if tg_op = 'UPDATE' and new.email is distinct from old.email then
    raise exception 'School account email is immutable; contact the school administrator' using errcode = '23514';
  end if;
  return new;
end $$;

create or replace function public.provision_profile() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles(id, student_id)
  values(new.id, substring(lower(new.email) from '^sa([0-9]{6})@foonyewsa\.edu\.my$'));
  insert into public.platform_roles(user_id) values(new.id);
  return new;
end $$;

create or replace function public.is_verified() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists(select 1 from auth.users u where u.id = (select auth.uid())
    and u.email_confirmed_at is not null
    and u.email ~* '^[^@[:space:][:cntrl:]]+@foonyewsa\.edu\.my$');
$$;
