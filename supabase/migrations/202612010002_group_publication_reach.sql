-- Count the intended roster. Management access to other groups does not add a recipient.
create or replace function public.class_reach(p_group uuid)
returns integer language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.announcement_can_publish(p_group) then
    raise exception 'Active teach access required';
  end if;

  return (
    select count(*) from public.memberships m
    where public.group_eligible(m.user_id) and (
      p_group is null
      or exists (select from public.group_students s where s.group_id = p_group and s.user_id = m.user_id)
      or exists (select from public.club_groups g where g.id = p_group and g.teacher_id = m.user_id)
    )
  );
end $$;
