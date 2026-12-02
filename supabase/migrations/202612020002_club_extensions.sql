create schema club_v2;
revoke all on schema club_v2 from public, anon, authenticated;

create table club_v2.polls (
  id uuid primary key,
  author uuid not null references public.profiles,
  question text not null check (length(question) between 1 and 240),
  options text[] not null,
  closes_at timestamptz not null,
  created_at timestamptz not null default clock_timestamp(),
  closed boolean not null default false
);
create table club_v2.responses (
  poll_id uuid references club_v2.polls,
  member uuid references public.profiles,
  choice integer,
  answer text check (length(answer) between 1 and 1000),
  primary key (poll_id, member),
  check ((choice is null) <> (answer is null))
);
create table club_v2.tasks (
  id uuid primary key,
  author uuid not null references public.profiles,
  assignee uuid not null references public.profiles,
  title text not null check (length(title) between 1 and 160),
  description text not null check (length(description) <= 2000),
  due_at timestamptz not null,
  completed_at timestamptz,
  cancelled boolean not null default false,
  created_at timestamptz not null default clock_timestamp()
);
create index tasks_assignee on club_v2.tasks(assignee, due_at);
create table club_v2.requests (
  id uuid primary key,
  requester uuid not null references public.profiles,
  kind text not null check (kind in ('access','correction','deletion')),
  description text not null check (length(description) <= 1500),
  status text not null default 'submitted' check (status in ('submitted','reviewing','completed','declined','withdrawn')),
  reply text not null default '' check (length(reply) <= 1500),
  created_at timestamptz not null default clock_timestamp(),
  updated_at timestamptz not null default clock_timestamp()
);
create unique index requests_one_open on club_v2.requests(requester, kind)
  where status in ('submitted','reviewing');
alter table club_v2.polls enable row level security;
alter table club_v2.responses enable row level security;
alter table club_v2.tasks enable row level security;
alter table club_v2.requests enable row level security;
revoke all on all tables in schema club_v2 from public, anon, authenticated;

create function club_v2.can_manage() returns boolean
language sql stable set search_path = '' as $$
  select public.is_member() and (
    public.is_super_admin() or exists (
      select from club_private.member_positions mp
      join public.committee_positions p on p.id = mp.position_id and p.active
      where mp.member_id = auth.uid()
    )
  );
$$;

-- The same member row owns every retry. Match the payload before accepting it.
create function public.v2_publish_poll(
  p_id uuid, p_question text, p_options text[], p_closes timestamptz
) returns void language plpgsql security definer set search_path = '' as $$
declare
  normalized_options text[];
begin
  if not club_v2.can_manage() then raise exception 'Committee access required.' using errcode = '42501'; end if;
  perform pg_advisory_xact_lock(hashtextextended(p_id::text, 2602));
  if coalesce(cardinality(p_options), 0) not in (0,2,3,4,5,6)
    or exists (select from unnest(p_options) o where o is null or length(btrim(o)) not between 1 and 120)
    or (select count(distinct lower(btrim(o))) from unnest(p_options) o) <> coalesce(cardinality(p_options), 0)
  then raise exception 'Enter two to six different choices.'; end if;
  select coalesce(array_agg(btrim(o) order by i), '{}') into normalized_options
  from unnest(p_options) with ordinality u(o, i);
  if exists (select from club_v2.polls p where p.id=p_id and p.author=auth.uid()
    and p.question=btrim(p_question) and p.options=normalized_options and p.closes_at=p_closes) then return; end if;
  if p_closes is null or not isfinite(p_closes) or p_closes <= clock_timestamp()
  then raise exception 'Enter a future deadline.'; end if;
  insert into club_v2.polls(id, author, question, options, closes_at)
  values (p_id, auth.uid(), btrim(p_question), normalized_options, p_closes);
  insert into public.audit_logs(actor_id, action, target_id) values (auth.uid(), 'poll.publish', p_id);
end $$;

create function public.v2_respond(
  p_id uuid, p_choice integer, p_answer text
) returns void language plpgsql security definer set search_path = '' as $$
declare poll club_v2.polls;
begin
  if not public.is_member() then raise exception 'Active club membership is required.' using errcode = '42501'; end if;
  select * into poll from club_v2.polls where id = p_id for update;
  if not found then raise exception 'Poll unavailable.'; end if;
  if exists (select from club_v2.responses where poll_id=p_id and member=auth.uid()) then
    if exists (select from club_v2.responses where poll_id=p_id and member=auth.uid()
      and choice is not distinct from p_choice and answer is not distinct from btrim(p_answer)) then return; end if;
    raise exception 'You already responded.';
  end if;
  if poll.closed or poll.closes_at <= clock_timestamp() then raise exception 'Responses have closed.'; end if;
  if cardinality(poll.options) = 0 then
    if p_choice is not null or coalesce(length(btrim(p_answer)),0) not between 1 and 1000
      then raise exception 'Enter an answer.'; end if;
  elsif p_answer is not null or p_choice is null or p_choice not between 1 and cardinality(poll.options)
    then raise exception 'Choose an answer.';
  end if;
  insert into club_v2.responses values (p_id, auth.uid(), p_choice, btrim(p_answer));
end $$;

create function public.v2_close_poll(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not club_v2.can_manage() then raise exception 'Committee access required.' using errcode = '42501'; end if;
  if not exists(select from club_v2.polls where id=p_id and (author=auth.uid() or public.is_super_admin()))
  then raise exception 'Poll unavailable.' using errcode = '42501'; end if;
  update club_v2.polls set closed=true where id=p_id and (author=auth.uid() or public.is_super_admin()) and not closed;
  if found then
    insert into public.audit_logs(actor_id, action, target_id) values (auth.uid(), 'poll.close', p_id);
  end if;
end $$;

create function public.v2_poll_results(p_id uuid, p_page integer) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare poll club_v2.polls;
begin
  if not club_v2.can_manage() then raise exception 'Committee access required.' using errcode = '42501'; end if;
  select * into poll from club_v2.polls where id=p_id;
  if not found then raise exception 'Poll unavailable.'; end if;
  return jsonb_build_object(
    'total', (select count(*) from club_v2.responses where poll_id=p_id),
    'counts', (select coalesce(jsonb_agg(jsonb_build_object('label', o, 'count',
      (select count(*) from club_v2.responses where poll_id=p_id and choice=i)) order by i), '[]')
      from unnest(poll.options) with ordinality u(o,i)),
    'answers', (select coalesce(jsonb_agg(a.answer order by a.answer), '[]') from (
      select answer from club_v2.responses where poll_id=p_id and answer is not null
      order by answer, member limit 21 offset greatest(p_page,0)::bigint*20
    ) a)
  );
end $$;

create function public.v2_assignees(p_search text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(to_jsonb(p) order by p.display_name, p.id), '[]')
  from (
    select u.id, u.display_name, u.student_id from public.profiles u
    join public.memberships m on m.user_id=u.id and m.status='active'
    where club_v2.can_manage() and public.group_eligible(u.id) and
      strpos(lower(concat_ws(' ',u.display_name,u.name_en,u.name_zh,u.student_id)), lower(left(btrim(coalesce(p_search,'')), 120))) > 0
    order by u.display_name,u.id limit 20
  ) p;
$$;

create function public.v2_assign(
  p_id uuid, p_assignee uuid, p_title text, p_description text, p_due timestamptz
) returns void language plpgsql security definer set search_path = '' as $$
begin
  if not club_v2.can_manage() then raise exception 'Committee access required.' using errcode = '42501'; end if;
  perform pg_advisory_xact_lock(hashtextextended(p_id::text, 2602));
  if exists (select from club_v2.tasks where id=p_id and author=auth.uid() and assignee=p_assignee
    and title=btrim(p_title) and description=btrim(p_description) and due_at=p_due) then return; end if;
  if not public.group_eligible(p_assignee) then raise exception 'Choose an active club member.'; end if;
  if p_due is null or not isfinite(p_due) or p_due <= clock_timestamp()
  then raise exception 'Enter a future deadline.'; end if;
  insert into club_v2.tasks(id,author,assignee,title,description,due_at)
  values (p_id,auth.uid(),p_assignee,btrim(p_title),btrim(p_description),p_due);
  insert into public.audit_logs(actor_id,action,target_id) values (auth.uid(),'task.assign',p_id);
end $$;

create function public.v2_task_change(p_id uuid, p_action text) returns void
language plpgsql security definer set search_path = '' as $$
declare task club_v2.tasks;
begin
  if not public.is_member() then raise exception 'Active club membership is required.' using errcode = '42501'; end if;
  select * into task from club_v2.tasks where id=p_id for update;
  if not found then raise exception 'Task unavailable.' using errcode = '42501'; end if;
  if p_action='complete' and task.assignee=auth.uid() and not task.cancelled then
    if task.completed_at is not null then return; end if;
    update club_v2.tasks set completed_at=clock_timestamp() where id=p_id;
  elsif p_action in ('cancel','reopen') and club_v2.can_manage()
    and (task.author=auth.uid() or public.is_super_admin()) then
    if p_action='cancel' then
      if task.cancelled then return; end if;
      update club_v2.tasks set cancelled=true where id=p_id;
    else
      if not task.cancelled and task.completed_at is null then return; end if;
      update club_v2.tasks set cancelled=false, completed_at=null where id=p_id;
    end if;
  else raise exception 'Task unavailable.' using errcode = '42501';
  end if;
  insert into public.audit_logs(actor_id,action,target_id) values (auth.uid(),'task.'||p_action,p_id);
end $$;

create function public.v2_submit_request(p_id uuid, p_kind text, p_description text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_active_user() then raise exception 'Verified active account required.' using errcode = '42501'; end if;
  perform pg_advisory_xact_lock(hashtextextended(p_id::text, 2602));
  if exists(select from club_v2.requests where id=p_id and requester=auth.uid() and kind=p_kind
    and description=btrim(p_description)) then return; end if;
  insert into club_v2.requests(id,requester,kind,description)
  values (p_id,auth.uid(),p_kind,btrim(p_description));
  insert into public.audit_logs(actor_id,action,target_id) values (auth.uid(),'privacy.submit',p_id);
exception when unique_violation then raise exception 'A request of this type is already open.';
end $$;

create function public.v2_request_change(p_id uuid, p_status text, p_reply text)
returns void language plpgsql security definer set search_path = '' as $$
declare item club_v2.requests;
begin
  if not public.is_active_user() then raise exception 'Verified active account required.' using errcode = '42501'; end if;
  select * into item from club_v2.requests where id=p_id for update;
  if not found then raise exception 'Request unavailable.' using errcode = '42501'; end if;
  if item.requester=auth.uid() and p_status='withdrawn' then
    if item.status='withdrawn' then return; end if;
    if item.status='submitted' then
      update club_v2.requests set status=p_status, updated_at=clock_timestamp() where id=p_id;
    else raise exception 'This request can no longer be withdrawn.'; end if;
  elsif public.is_super_admin() and item.requester<>auth.uid() and p_status in ('reviewing','completed','declined') then
    if item.status=p_status and item.reply=btrim(p_reply) then return; end if;
    if item.status not in ('submitted','reviewing') then raise exception 'This request has been resolved.'; end if;
    if p_status in ('completed','declined') and coalesce(length(btrim(p_reply)),0)=0 then
      raise exception 'Explain the resolution to the requester.';
    end if;
    update club_v2.requests set status=p_status, reply=btrim(p_reply), updated_at=clock_timestamp() where id=p_id;
  else raise exception 'Request unavailable.' using errcode = '42501';
  end if;
  insert into public.audit_logs(actor_id,action,target_id) values (auth.uid(),'privacy.'||p_status,p_id);
end $$;

create function public.v2_board(p_section text, p_page integer)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  items jsonb := '[]';
  manage boolean := club_v2.can_manage();
  root boolean := public.is_super_admin();
  row_offset bigint := greatest(p_page,0)::bigint*20;
  attended bigint := 0;
begin
  if p_section='privacy' then
    if not public.is_active_user() then raise exception 'Verified active account required.' using errcode = '42501'; end if;
    select coalesce(jsonb_agg(to_jsonb(x) order by x.updated_at desc,x.id), '[]') into items from (
      select r.id,r.kind,r.description,r.status,r.reply,r.updated_at,r.requester=auth.uid() as mine,
        case when root and r.requester<>auth.uid() then u.display_name end as requester,
        case when root and r.requester<>auth.uid() then u.student_id end as requester_student_id
      from club_v2.requests r join public.profiles u on u.id=r.requester
      where r.requester=auth.uid() or root
      order by r.updated_at desc,r.id limit 21 offset row_offset
    ) x;
    return jsonb_build_object('items',items,'manage',root);
  end if;
  if not public.is_member() then raise exception 'Active club membership is required.' using errcode = '42501'; end if;
  if p_section='polls' then
    select coalesce(jsonb_agg(to_jsonb(x) order by x.closed, x.closes_at desc,x.id), '[]') into items from (
      select p.id,p.question,p.options,p.closes_at,p.closed or p.closes_at<=statement_timestamp() as closed,
        manage and (p.author=auth.uid() or root) as can_close,
        exists(select from club_v2.responses where poll_id=p.id and member=auth.uid()) as responded
      from club_v2.polls p order by 5,p.closes_at desc,p.id limit 21 offset row_offset
    ) x;
  elsif p_section='tasks' then
    select coalesce(jsonb_agg(to_jsonb(x) order by x.due_at desc,x.id), '[]') into items from (
      select t.id,t.title,t.description,t.due_at,t.completed_at,t.cancelled,t.due_at<=statement_timestamp() as overdue,u.display_name as assignee,
        t.assignee=auth.uid() as mine, manage and (t.author=auth.uid() or root) as can_manage
      from club_v2.tasks t join public.profiles u on u.id=t.assignee
      where t.assignee=auth.uid() or (manage and (t.author=auth.uid() or root))
      order by t.due_at desc,t.id limit 21 offset row_offset
    ) x;
  elsif p_section='rewards' then
    select count(*) into attended from attendance_private.records r
    join attendance_private.sessions s on s.id=r.session_id
    where r.student=auth.uid() and r.status in ('Present','Late') and least(s.expires,s.closed)<=statement_timestamp();
  else raise exception 'Unknown section.';
  end if;
  return jsonb_build_object('items',items,'manage',manage,'attendance',attended,'points',attended*10);
end $$;

revoke all on function club_v2.can_manage() from public, anon, authenticated;
do $$
declare api regprocedure;
begin
  for api in select p.oid::regprocedure from pg_proc p where p.pronamespace='public'::regnamespace
    and p.proname in ('v2_board','v2_publish_poll','v2_respond','v2_close_poll','v2_poll_results',
      'v2_assignees','v2_assign','v2_task_change','v2_submit_request','v2_request_change')
  loop
    execute format('revoke all on function %s from public, anon, authenticated', api);
    execute format('grant execute on function %s to authenticated', api);
  end loop;
end $$;
