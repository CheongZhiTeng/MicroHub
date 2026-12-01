import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import {
  homeworkBackend,
  admin,
  alice,
  bob,
  secondAdmin,
} from './homework-backend.mjs';

test('checked audiences, private weekly deadlines and authorized latest-version queues', async (t) => {
  const { db, as } = await homeworkBackend();
  t.after(() => db.close());
  const id = randomUUID();
  const scalar = async (user, sql, args = []) =>
    (await as(user, 'select ' + sql + ' as value', args))[0].value;
  await scalar(
    admin,
    "hw_save_assignment($1,0,'Practice','Read this',now()+interval '2 days',10,true,true,true,'selected',$2)",
    [id, [alice]],
  );
  await assert.rejects(
    scalar(admin, 'daily_publish($1,1,9)', [id]),
    /Audience changed/,
  );
  assert.equal(
    (await db.query('select lifecycle from assignments where id=$1', [id]))
      .rows[0].lifecycle,
    'draft',
  );
  await scalar(admin, 'daily_publish($1,1,1)', [id]);
  const due = "select id from daily_due('all',now(),now()+interval '7 days')";
  assert.deepEqual(await as(alice, due), [{ id }]);
  assert.deepEqual(await as(bob, due), []);
  await db.query(
    "update assignment_recipients set extension_at=now()+interval '2 weeks' where assignment_id=$1",
    [id],
  );
  assert.deepEqual(await as(alice, due), []);
  await scalar(alice, "hw_save_draft($1,0,0,'answer','')", [id]);
  await scalar(alice, 'hw_submit($1,0,1,$2)', [id, randomUUID()]);
  const queue = 'select member_id,version_id from daily_queue($1)';
  assert.deepEqual(await as(alice, queue, [id]), []);
  const [row] = await as(admin, queue, [id]);
  assert.equal(row.member_id, alice);
  const [item] = await scalar(admin, "daily_list(true,'all','all','',0)");
  assert.equal(item.pending, 1);
  await scalar(admin, "hw_review($1,0,'release',8,'Good',true,null,$2)", [
    row.version_id,
    randomUUID(),
  ]);
  assert.deepEqual(await as(admin, queue, [id]), []);
  await db.query(
    "update platform_roles set role='super_admin' where user_id=$1",
    [admin],
  );
  assert.equal(await scalar(admin, 'class_reach(null)'), 4);
  await assert.rejects(scalar(bob, 'class_reach(null)'), /teach/);
  await assert.rejects(
    scalar(admin, "daily_announcement($1,null,'News','Read',1)", [
      randomUUID(),
    ]),
    /Audience changed/,
  );
  await assert.rejects(
    scalar(
      admin,
      "daily_event($1,null,0,'Practice','Hall','',now(),now()+interval '1 hour',false,1)",
      [randomUUID()],
    ),
    /Audience changed/,
  );
});

test('group publication counts the roster while retaining management access', async (t) => {
  const { db, as } = await homeworkBackend();
  t.after(() => db.close());
  const group = randomUUID(),
    event = randomUUID(),
    notice = randomUUID();
  await db.query(
    "update platform_roles set role='super_admin' where user_id in ($1,$2)",
    [admin, secondAdmin],
  );
  await db.query(
    "insert into club_groups(id,name,state,teacher_id) values($1,'Group 1','active',$2)",
    [group, admin],
  );
  await db.query(
    'insert into group_students(group_id,user_id,leader) values($1,$2,true),($1,$3,false)',
    [group, alice, bob],
  );
  const read = async (user, sql, params = []) =>
    (await as(user, 'select ' + sql + ' as value', params))[0].value;
  assert.equal(await read(admin, 'class_reach(null)'), 4);
  assert.equal(await read(admin, 'class_reach($1)', [group]), 3);
  const publish =
    "daily_event($1,$2,0,'Group meeting','','',now(),now()+interval '1 hour',false,$3)";
  await assert.rejects(
    read(admin, publish, [event, group, 4]),
    /Audience changed/,
  );
  await read(admin, publish, [event, group, 3]);
  await read(admin, "daily_announcement($1,$2,'Group news','Read',3)", [
    notice,
    group,
  ]);
  const events = "class_events_feed('all',null,null,0,false)";
  const notices = "announcement_feed(0,false)->'items'";
  for (const user of [admin, alice, bob, secondAdmin]) {
    assert.equal((await read(user, events))[0].group_id, group);
    assert.equal((await read(user, notices))[0].id, notice);
  }
  await db.query("update platform_roles set role='member' where user_id=$1", [
    secondAdmin,
  ]);
  assert.deepEqual(await read(secondAdmin, events), []);
  assert.deepEqual(await read(secondAdmin, notices), []);
  await db.query("update profiles set status='suspended' where id=$1", [bob]);
  assert.equal(await read(admin, 'class_reach($1)', [group]), 2);
});
