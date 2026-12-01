create table club_private.member_positions (
  member_id uuid not null references public.memberships(user_id) on delete cascade,
  position_id uuid not null references public.committee_positions(id),
  primary key (member_id, position_id)
);
create index member_positions_by_position on club_private.member_positions(position_id);
revoke all on club_private.member_positions from public, anon, authenticated;

insert into club_private.member_positions(member_id, position_id)
select m.user_id, m.committee_position_id
from public.memberships m join public.committee_positions p on p.id = m.committee_position_id
where m.status = 'active' and p.active;

-- Older clients can still replace the single position they know about.
create function club_private.sync_legacy_position() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.status <> 'active' then
    delete from club_private.member_positions where member_id = new.user_id;
    return new;
  end if;
  if tg_op = 'UPDATE' then
    if new.committee_position_id is not distinct from old.committee_position_id then
      return new;
    end if;
    delete from club_private.member_positions
    where member_id = new.user_id and position_id = old.committee_position_id;
  end if;
  insert into club_private.member_positions(member_id, position_id)
    select new.user_id, id from public.committee_positions
    where id = new.committee_position_id and active
  on conflict do nothing;
  return new;
end $$;
revoke all on function club_private.sync_legacy_position() from public, anon, authenticated;
create trigger membership_legacy_position
after insert or update of committee_position_id, status on public.memberships
for each row execute function club_private.sync_legacy_position();

create or replace view club_private.roster as
select p.id,p.student_id,p.name_en,p.name_zh,p.display_name,p.status::text as account,
  m.status::text as membership,m.committee_position_id as position_id,
  coalesce(r.office,case when r.role='super_admin' then 'teach' else r.role::text end) as identity,
  s.group_id,coalesce(led.name,g.name) as group_name,
  md5(row(m.updated_at,r.updated_at,p.updated_at,r.office,s.group_id,s.leader,
    led.id,m.committee_position_id,positions.ids)::text) as version,
  coalesce(led.id,s.group_id) as roster_group_id,
  positions.ids as position_ids
from public.memberships m
join public.profiles p on p.id=m.user_id
join public.platform_roles r on r.user_id=p.id
left join public.group_students s on s.user_id=p.id
left join public.club_groups g on g.id=s.group_id
left join lateral (
  select cg.id,cg.name from public.club_groups cg
  where cg.teacher_id=p.id and cg.state<>'archived' order by cg.id limit 1
) led on true
cross join lateral (
  select coalesce(array_agg(mp.position_id order by mp.position_id),'{}'::uuid[]) as ids
  from club_private.member_positions mp where mp.member_id=m.user_id
) positions;

create function public.club_member_positions(p_members uuid[])
returns table(member_id uuid, position_id uuid, title text)
language sql stable security definer set search_path = '' as $$
  select mp.member_id, mp.position_id, pos.title
  from club_private.member_positions mp
  join public.memberships m on m.user_id=mp.member_id and m.status='active'
  join public.profiles p on p.id=mp.member_id and p.status='active'
  join public.committee_positions pos on pos.id=mp.position_id and pos.active
  where (select public.is_member()) and mp.member_id=any(p_members)
  order by pos.title, pos.id
$$;

create function public.club_set_member_positions(p_id uuid, p_version text, p_positions uuid[], p_reason text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  person club_private.roster;
  selected uuid[];
  legacy_id uuid;
begin
  perform pg_advisory_xact_lock(245619,1);
  if not public.is_super_admin() then raise exception 'Full administrator required.'; end if;
  if nullif(trim(p_reason),'') is null or length(p_reason)>500 then raise exception 'Enter a reason.'; end if;
  perform 1 from public.profiles where id=p_id for update;
  select * into person from club_private.roster where id=p_id;
  if not found or person.version is distinct from p_version then
    raise exception 'Record changed. Refresh and try again.';
  end if;
  if person.membership <> 'active' then raise exception 'Restore membership first.'; end if;
  if p_positions is null or array_position(p_positions,null) is not null then
    raise exception 'Position unavailable.';
  end if;
  select array(select distinct chosen.id from unnest(p_positions) as chosen(id) order by chosen.id) into selected;
  if exists (
    select 1 from unnest(selected) as chosen(id)
    where not exists (select 1 from public.committee_positions pos where pos.id=chosen.id and pos.active)
  ) then raise exception 'Position unavailable.'; end if;
  if selected = person.position_ids then return; end if;

  legacy_id := case when person.position_id = any(selected) then person.position_id else selected[1] end;
  update public.memberships set committee_position_id=legacy_id where user_id=p_id;
  delete from club_private.member_positions where member_id=p_id and not (position_id=any(selected));
  insert into club_private.member_positions(member_id, position_id)
    select p_id, unnest(selected) on conflict do nothing;
  perform club_private.audit('member.position',p_id,jsonb_build_object(
    'reason',trim(p_reason),'before',jsonb_build_object('positions',person.position_ids),
    'after',jsonb_build_object('positions',selected)
  ));
end $$;
revoke all on function public.club_member_positions(uuid[]),
  public.club_set_member_positions(uuid,text,uuid[],text) from public, anon, authenticated;
grant execute on function public.club_member_positions(uuid[]),
  public.club_set_member_positions(uuid,text,uuid[],text) to authenticated;

-- Serialize position changes with assignments and clean up secondary assignments too.
alter function public.club_position_save(uuid,text,boolean,text) set schema club_private;
revoke all on function club_private.club_position_save(uuid,text,boolean,text) from public, anon, authenticated;
create function public.club_position_save(p_id uuid,p_title text,p_active boolean,p_previous text)
returns void language plpgsql security definer set search_path='' as $$
declare former_primary uuid[];
begin
  perform pg_advisory_xact_lock(245619,1);
  if not public.is_super_admin() then raise exception 'Full administrator required.'; end if;
  if not p_active then
    select array_agg(user_id) into former_primary from public.memberships where committee_position_id=p_id;
  end if;
  perform club_private.club_position_save(p_id,p_title,p_active,p_previous);
  if not p_active then
    delete from club_private.member_positions where position_id=p_id;
    update public.memberships m set committee_position_id=(
      select mp.position_id from club_private.member_positions mp
      where mp.member_id=m.user_id order by mp.position_id limit 1
    ) where m.user_id=any(former_primary) and m.status='active' and m.committee_position_id is null
      and exists (select 1 from club_private.member_positions mp where mp.member_id=m.user_id);
  end if;
end $$;
revoke all on function public.club_position_save(uuid,text,boolean,text) from public, anon, authenticated;
grant execute on function public.club_position_save(uuid,text,boolean,text) to authenticated;
