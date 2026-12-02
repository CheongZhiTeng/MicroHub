// Synthetic data only. This script never connects to a hosted environment.
import assert from 'node:assert/strict';
import { Buffer } from 'node:buffer';
import { randomUUID, createHash } from 'node:crypto';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import {
  admin,
  alice,
  bob,
  homeworkBackend,
} from '../tests/homework-backend.mjs';

const directory = await mkdtemp(join(tmpdir(), 'microhub-restore-'));
const archive = join(directory, 'microhub.tar.gz');
const hash = (data) => createHash('sha256').update(data).digest('hex');
const fixture = {
  group: randomUUID(),
  resource: randomUUID(),
  poll: randomUUID(),
  request: randomUUID(),
};
const file = Buffer.from('Synthetic worksheet').toString('base64');
let source;
let target;
try {
  const { db, as } = await homeworkBackend();
  source = db;
  await db.query(
    "update public.platform_roles set role='super_admin' where user_id=$1",
    [admin],
  );
  await db.query(
    "insert into public.club_groups(id,name,state,teacher_id) values ($1,'Drill group','active',$2)",
    [fixture.group, admin],
  );
  await db.query('insert into public.group_students values ($1,$2,false)', [
    alice,
    fixture.group,
  ]);
  await as(admin, 'select public.resource_save($1,0,$2,$3,$4,null,$5,$6)', [
    fixture.resource,
    fixture.group,
    'Backup sample',
    'Restore drill',
    'worksheet.txt',
    file,
  ]);
  await as(
    admin,
    "select public.v2_publish_poll($1,'Training slot',array['AM','PM'],now()+interval '1 day')",
    [fixture.poll],
  );
  await as(alice, 'select public.v2_respond($1,1,null)', [fixture.poll]);
  await as(
    alice,
    "select public.v2_submit_request($1,'correction','Synthetic request')",
    [fixture.request],
  );

  const data = Buffer.from(await (await db.dumpDataDir('gzip')).arrayBuffer());
  await writeFile(archive, data, { mode: 0o600 });
  const checksum = hash(data);
  await source.close();
  source = undefined;

  const restored = await readFile(archive);
  assert.equal(hash(restored), checksum);
  target = new PGlite({
    loadDataDir: new Blob([restored]),
    extensions: {
      pgcrypto: {
        name: 'pgcrypto',
        setup: async () => ({
          bundlePath: new URL(
            './pgcrypto.tar.gz',
            import.meta.resolve('@electric-sql/pglite'),
          ),
        }),
      },
    },
  });
  async function verifyAs(id, sql, values = []) {
    return target.transaction(async (tx) => {
      await tx.exec('set local role authenticated');
      await tx.query("select set_config('request.jwt.claim.sub',$1,true)", [
        id,
      ]);
      return (await tx.query(sql, values)).rows[0].result;
    });
  }
  assert.deepEqual(
    await verifyAs(alice, 'select public.resource_download($1,1) as result', [
      fixture.resource,
    ]),
    {
      filename: 'worksheet.txt',
      base64: file,
    },
  );
  assert.equal(
    await verifyAs(bob, 'select public.resource_download($1,1) as result', [
      fixture.resource,
    ]),
    null,
  );
  assert.deepEqual(
    (
      await verifyAs(admin, 'select public.v2_poll_results($1,0) as result', [
        fixture.poll,
      ])
    ).counts,
    [
      { label: 'AM', count: 1 },
      { label: 'PM', count: 0 },
    ],
  );
  assert.equal(
    (await verifyAs(alice, "select public.v2_board('privacy',0) as result"))
      .items[0].id,
    fixture.request,
  );
  assert.deepEqual(
    (await verifyAs(bob, "select public.v2_board('privacy',0) as result"))
      .items,
    [],
  );
  await assert.rejects(
    target.transaction(async (tx) => {
      await tx.exec('set local role anon');
      await tx.query('select public.resource_download($1,1)', [
        fixture.resource,
      ]);
    }),
    /permission denied/,
  );
  console.log(
    `Restored ${data.length} bytes into an isolated database. SHA-256 ${checksum}`,
  );
  console.log(
    'Verified file bytes, group access, anonymous denial, poll counts and private requests.',
  );
} finally {
  await target?.close();
  await source?.close();
  await rm(directory, { recursive: true, force: true });
}
