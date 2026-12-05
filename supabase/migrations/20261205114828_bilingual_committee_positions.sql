-- Keep title as the English field and the fallback for existing positions.
alter table public.committee_positions
  add column title_zh text check (
    title_zh = trim(title_zh)
    and char_length(title_zh) between 1 and 80
    and title_zh ~ '[^[:space:]]'
  );

create function public.club_member_positions_bilingual(p_members uuid[])
returns table(member_id uuid, position_id uuid, title text, title_zh text)
language sql stable security invoker set search_path = '' as $$
  select assignment.member_id, assignment.position_id, assignment.title, position.title_zh
  from public.club_member_positions(p_members) as assignment
  join public.committee_positions position on position.id = assignment.position_id
  order by assignment.title, assignment.position_id
$$;

create function public.club_position_save_bilingual(
  p_id uuid, p_title_en text, p_title_zh text, p_active boolean,
  p_previous text, p_previous_zh text
)
returns void language plpgsql security definer set search_path = '' as $$
declare
  next_zh text := nullif(trim(p_title_zh), '');
  previous_zh text;
begin
  perform pg_advisory_xact_lock(245619, 1);
  if not public.is_super_admin() then raise exception 'Full administrator required.'; end if;
  if next_zh is not null and (char_length(next_zh) > 80 or next_zh !~ '[^[:space:]]') then
    raise exception 'Enter a Chinese position name of up to 80 characters.';
  end if;
  if next_zh is null and (p_active or p_previous is null or p_previous_zh is not null) then
    raise exception 'Enter a Chinese position name of up to 80 characters.';
  end if;
  if p_previous is not null then
    select position.title_zh into previous_zh
    from public.committee_positions position where position.id = p_id;
    if not found or previous_zh is distinct from p_previous_zh then
      raise exception 'Record changed. Refresh and try again.';
    end if;
  end if;

  perform public.club_position_save(p_id, p_title_en, p_active, p_previous);
  if previous_zh is distinct from next_zh then
    update public.committee_positions set title_zh = next_zh where id = p_id;
    perform club_private.audit('position.translation', p_id, jsonb_build_object(
      'before', jsonb_build_object('title_zh', previous_zh),
      'after', jsonb_build_object('title_zh', next_zh)
    ));
  end if;
end
$$;

revoke all on function public.club_member_positions_bilingual(uuid[]),
  public.club_position_save_bilingual(uuid, text, text, boolean, text, text)
  from public, anon, authenticated;
grant execute on function public.club_member_positions_bilingual(uuid[]),
  public.club_position_save_bilingual(uuid, text, text, boolean, text, text)
  to authenticated;
