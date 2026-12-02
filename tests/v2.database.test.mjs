import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import {
  admin,
  alice,
  bob,
  secondAdmin,
  homeworkBackend,
} from './homework-backend.mjs';

test('V2 polls, committee tasks, attendance rewards and privacy requests enforce their server-side boundaries', async (t) => {
  const { db, as } = await homeworkBackend();
  t.after(() => db.close());
  await db.query(
    "update platform_roles set role='super_admin' where user_id=$1",
    [admin],
  );
  const {
    rows: [position],
  } = await db.query(
    "insert into committee_positions(title) values ('Activities') returning id",
  );
  await db.query(
    'insert into club_private.member_positions(member_id,position_id) values($1,$2)',
    [alice, position.id],
  );
  const future = new Date(Date.now() + 86400000).toISOString();
  const past = new Date(Date.now() - 86400000).toISOString();
  const poll = randomUUID(),
    survey = randomUUID(),
    task = randomUUID(),
    request = randomUUID();
  async function call(actor, name, args = []) {
    const [row] = await as(
      actor,
      'select public.' +
        name +
        '(' +
        args.map((_, i) => '$' + (i + 1)).join(',') +
        ') result',
      args,
    );
    return row.result;
  }
  const board = (actor, section) => call(actor, 'v2_board', [section, 0]);
  const publish = (actor, id, question, choices, end = future) =>
    call(actor, 'v2_publish_poll', [id, question, choices, end]);
  const respond = (actor, id, choice, answer = null) =>
    call(actor, 'v2_respond', [id, choice, answer]);
  const results = (actor, id) => call(actor, 'v2_poll_results', [id, 0]);
  await assert.rejects(
    publish(bob, poll, 'Pick a day', ['Tue', 'Fri']),
    /Committee access/,
  );
  await assert.rejects(
    publish(alice, poll, 'Pick a day', ['Tue', 'tue']),
    /different choices/,
  );
  await assert.rejects(
    publish(alice, poll, 'Pick a day', ['Tue', 'Fri'], past),
    /future deadline/,
  );
  await publish(alice, poll, 'Pick a day', ['Tue', 'Fri']);
  await publish(alice, poll, 'Pick a day', ['Tue', 'Fri']);
  await assert.rejects(respond(bob, poll, 3), /Choose an answer/);
  await respond(bob, poll, 2);
  await respond(bob, poll, 2);
  await assert.rejects(respond(bob, poll, 1), /already responded/);
  assert.equal((await board(bob, 'polls')).items[0].responded, true);
  await assert.rejects(results(bob, poll), /Committee access/);
  assert.deepEqual(await results(alice, poll), {
    total: 1,
    counts: [
      { label: 'Tue', count: 0 },
      { label: 'Fri', count: 1 },
    ],
    answers: [],
  });
  await db.query('update club_v2.polls set closes_at=$2 where id=$1', [
    poll,
    past,
  ]);
  await assert.rejects(respond(secondAdmin, poll, 1), /closed/);
  await publish(alice, survey, 'Suggest an activity', []);
  await respond(bob, survey, null, 'Practice session');
  assert.deepEqual((await results(alice, survey)).answers, [
    'Practice session',
  ]);
  await call(alice, 'v2_close_poll', [survey]);
  await assert.rejects(
    respond(secondAdmin, survey, null, 'Other suggestion'),
    /closed/,
  );

  assert.equal((await call(bob, 'v2_assignees', [''])).length, 0);
  assert.equal((await call(alice, 'v2_assignees', ['Bob']))[0].id, bob);
  await assert.rejects(
    call(alice, 'v2_assign', [task, bob, 'Prepare guide', 'Draft first', past]),
    /future deadline/,
  );
  await call(alice, 'v2_assign', [
    task,
    bob,
    'Prepare guide',
    'Draft first',
    future,
  ]);
  await call(alice, 'v2_assign', [
    task,
    bob,
    'Prepare guide',
    'Draft first',
    future,
  ]);
  assert.equal((await board(alice, 'tasks')).items[0].can_manage, true);
  assert.equal((await board(bob, 'tasks')).items[0].mine, true);
  assert.deepEqual((await board(secondAdmin, 'tasks')).items, []);
  await assert.rejects(
    call(secondAdmin, 'v2_task_change', [task, 'complete']),
    /Task unavailable/,
  );
  await call(bob, 'v2_task_change', [task, 'complete']);
  await call(bob, 'v2_task_change', [task, 'complete']);
  assert.ok((await board(alice, 'tasks')).items[0].completed_at);
  await call(alice, 'v2_task_change', [task, 'reopen']);
  assert.equal((await board(bob, 'tasks')).items[0].completed_at, null);
  await call(alice, 'v2_task_change', [task, 'cancel']);
  await assert.rejects(
    call(bob, 'v2_task_change', [task, 'complete']),
    /Task unavailable/,
  );

  await call(bob, 'v2_submit_request', [request, 'deletion', 'Test request']);
  await assert.rejects(
    call(bob, 'v2_submit_request', [
      randomUUID(),
      'deletion',
      'Duplicate request',
    ]),
    /already open/,
  );
  assert.deepEqual((await board(alice, 'privacy')).items, []);
  assert.equal((await board(admin, 'privacy')).items[0].requester, 'Bob');
  assert.equal((await board(bob, 'privacy')).items[0].status, 'submitted');
  await assert.rejects(
    call(bob, 'v2_request_change', [request, 'completed', 'Own decision']),
    /unavailable/,
  );
  await assert.rejects(
    call(alice, 'v2_request_change', [request, 'reviewing', '']),
    /unavailable/,
  );
  await call(admin, 'v2_request_change', [request, 'reviewing', 'Received']);
  await assert.rejects(
    call(bob, 'v2_request_change', [request, 'withdrawn', '']),
    /no longer/,
  );
  await assert.rejects(
    call(admin, 'v2_request_change', [request, 'completed', '']),
    /Explain/,
  );
  await call(admin, 'v2_request_change', [
    request,
    'completed',
    'Processed per school policy',
  ]);
  assert.equal(
    (await board(bob, 'privacy')).items[0].reply,
    'Processed per school policy',
  );

  const attendance = randomUUID();
  await db.query(
    "insert into attendance_private.sessions (id,title,creator,opened,expires,secret,digest) values($1,'Practice',$2,now()-interval '1 hour',now()+interval '1 hour','abc'::bytea,'abc'::bytea)",
    [attendance, admin],
  );
  await db.query(
    "insert into attendance_private.records(session_id,student,name_en,name_zh,status) values($1,$2,'Bob','','Present'),($1,$3,'Alice','','Absent')",
    [attendance, bob, alice],
  );
  assert.equal((await board(bob, 'rewards')).points, 0);
  await db.query(
    'update attendance_private.sessions set expires=now() where id=$1',
    [attendance],
  );
  assert.equal((await board(bob, 'rewards')).points, 10);
  assert.equal((await board(alice, 'rewards')).points, 0);
  await db.query("update profiles set status='suspended' where id=$1", [bob]);
  await assert.rejects(board(bob, 'rewards'), /Active club membership/);
  await assert.rejects(board(bob, 'privacy'), /Verified active account/);
  await assert.rejects(
    db.transaction(async (tx) => {
      await tx.exec('set local role anon');
      await tx.query("select public.v2_board('polls',0)");
    }),
    /permission denied/,
  );
});
