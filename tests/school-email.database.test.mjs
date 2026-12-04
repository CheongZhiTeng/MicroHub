import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { homeworkBackend, admin, alice } from './homework-backend.mjs';

test('school-domain accounts require verification and approval and work without a student number', async (t) => {
  const { db, as } = await homeworkBackend();
  t.after(() => db.close());
  const newcomer = randomUUID();
  const second = randomUUID();
  const insert = (id, email) =>
    db.query('insert into auth.users values($1,$2,null)', [id, email]);
  for (const invalid of [
    'office@example.com',
    'office@foonyewsa.edu.my.evil.test',
    'office@other@foonyewsa.edu.my',
    '@foonyewsa.edu.my',
    'office name@foonyewsa.edu.my',
    'office@foonyewsa.edu.my\n',
  ])
    await assert.rejects(insert(randomUUID(), invalid), /school email/);

  await insert(newcomer, 'School.Office+Club@FOONYEWSA.EDU.MY');
  await insert(second, 'sa12345@foonyewsa.edu.my');
  assert.deepEqual(
    (
      await db.query(
        'select student_id from public.profiles where id in ($1,$2)',
        [newcomer, second],
      )
    ).rows,
    [{ student_id: null }, { student_id: null }],
  );
  assert.deepEqual(
    await as(
      alice,
      'select student_id from public.profiles where id = auth.uid()',
    ),
    [{ student_id: '000002' }],
  );
  await assert.rejects(
    as(newcomer, 'select public.apply_for_membership()'),
    /Verified active/,
  );
  await db.query('update auth.users set email_confirmed_at=now() where id=$1', [
    newcomer,
  ]);
  await as(
    newcomer,
    "update public.profiles set display_name='School Staff', class_name='Staff'",
  );
  const [application] = await as(
    newcomer,
    'select public.apply_for_membership() as id',
  );
  assert.deepEqual(await as(newcomer, 'select public.is_member() as member'), [
    { member: false },
  ]);
  await as(admin, 'select public.review_membership($1,true)', [application.id]);
  assert.deepEqual(await as(newcomer, 'select public.is_member() as member'), [
    { member: true },
  ]);

  const task = randomUUID();
  await as(
    admin,
    "select public.hw_save_assignment($1,0,'School task','',now()+interval '1 day',null,true,true,false,'selected',$2)",
    [task, [newcomer]],
  );
  await as(admin, 'select public.hw_publish($1,1)', [task]);
  assert.deepEqual(
    (
      await db.query(
        'select student_id from public.assignment_recipients where assignment_id=$1 and member_id=$2',
        [task, newcomer],
      )
    ).rows,
    [{ student_id: null }],
  );
});
