import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import {
  homeworkBackend,
  admin,
  alice,
  bob,
  secondAdmin,
} from './homework-backend.mjs';

test('multiple positions preserve existing assignments and enforce directory visibility and write permissions', async (t) => {
  const migration = '202612010001_multiple_committee_positions.sql';
  const { db, as } = await homeworkBackend({ beforeMigration: migration });
  t.after(() => db.close());
  const [secretary, librarian, chair] = [
    randomUUID(),
    randomUUID(),
    randomUUID(),
  ];
  await db.query(
    "insert into committee_positions(id,title) values($1,'Secretary'),($2,'Librarian'),($3,'Chair')",
    [secretary, librarian, chair],
  );
  await db.query(
    'update memberships set committee_position_id=$1 where user_id=$2',
    [secretary, alice],
  );
  await db.query(
    "update platform_roles set role='super_admin' where user_id=$1",
    [admin],
  );
  await db.exec(
    await readFile(
      new URL('../supabase/migrations/' + migration, import.meta.url),
      'utf8',
    ),
  );

  const read = async (user) =>
    (
      await as(
        user,
        'select title from club_member_positions(array[$1::uuid])',
        [alice],
      )
    ).map((row) => row.title);
  const version = async () =>
    (
      await as(
        admin,
        "select jsonb_array_elements(club_admin_panel('members')) as person",
      )
    ).find((row) => row.person.id === alice).person.version;
  const replace = (actor, rev, ids) =>
    as(actor, 'select club_set_member_positions($1,$2,$3,$4)', [
      alice,
      rev,
      ids,
      'Committee vote',
    ]);
  const legacy = (rev, id) =>
    as(
      admin,
      "select club_member_change($1,$2,'position',$3,'Legacy editor')",
      [alice, rev, id],
    );
  assert.deepEqual(await read(bob), ['Secretary']);
  await assert.rejects(
    as(bob, 'select * from club_private.member_positions'),
    /permission denied/,
  );
  await assert.rejects(
    db.transaction(async (tx) => {
      await tx.exec('set local role anon');
      await tx.query('select * from club_member_positions(array[$1::uuid])', [
        alice,
      ]);
    }),
    /permission denied/,
  );
  const initial = await version();
  await assert.rejects(
    replace(secondAdmin, initial, [librarian]),
    /administrator/,
  );
  await assert.rejects(replace(admin, initial, [randomUUID()]), /unavailable/);
  await replace(admin, initial, [secretary, librarian, librarian]);
  assert.deepEqual(await read(bob), ['Librarian', 'Secretary']);
  await assert.rejects(replace(admin, initial, []), /Record changed/);
  await legacy(await version(), chair);
  assert.deepEqual(await read(bob), ['Chair', 'Librarian']);
  await as(admin, "select club_position_save($1,'Chair',false,'Chair')", [
    chair,
  ]);
  assert.deepEqual(await read(bob), ['Librarian']);
  await assert.rejects(replace(admin, await version(), [chair]), /unavailable/);
  const previous = await version();
  await as(
    admin,
    "select club_position_save($1,'Librarian',false,'Librarian')",
    [librarian],
  );
  await assert.rejects(replace(admin, previous, [secretary]), /Record changed/);
  assert.deepEqual(await read(bob), []);
  await replace(admin, await version(), [secretary]);
  await replace(admin, await version(), []);
  assert.deepEqual(await read(bob), []);
  await replace(admin, await version(), [secretary]);
  await as(
    admin,
    "select club_member_change($1,$2,'suspend',null,'Suspend test')",
    [alice, await version()],
  );
  assert.deepEqual(await read(bob), []);
  assert.deepEqual(await read(alice), []);
  await as(
    admin,
    "select club_member_change($1,$2,'resume',null,'Resume test')",
    [alice, await version()],
  );
  assert.deepEqual(await read(bob), ['Secretary']);
  await as(
    admin,
    "select club_member_change($1,$2,'remove',null,'Remove test')",
    [alice, await version()],
  );
  await as(
    admin,
    "select club_member_change($1,$2,'restore',null,'Restore test')",
    [alice, await version()],
  );
  assert.deepEqual(await read(bob), []);
  const audit = await db.query(
    "select details from audit_logs where action='member.position' and details->>'reason'='Committee vote'",
  );
  assert(audit.rows.some((row) => row.details.after.positions.length === 2));
});
