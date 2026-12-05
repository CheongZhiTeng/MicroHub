// Disposable data and an explicit RPC bridge. Auth HTTP remains synthetic.
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { Buffer } = require('node:buffer');

const committeeTask = '10000000-0000-4000-8000-00000000000a';
const committeeTitle = 'Prepare the club agenda';
const announcementId = '10000000-0000-4000-8000-00000000000b';
const communityEvent = '10000000-0000-4000-8000-00000000000c';
const attendanceSession = '10000000-0000-4000-8000-000000000009';
const group = '10000000-0000-4000-8000-000000000001';
const teacher = '10000000-0000-4000-8000-000000000004';
const resource = '10000000-0000-4000-8000-000000000002';
const assignment = '10000000-0000-4000-8000-000000000003';
const resourceTitle = 'Falcons practice notes';
const assignmentTitle = 'Vector practice';
const answer = 'A vector has magnitude and direction.';
const filename = 'falcons.txt';
const file = Buffer.from('Falcons practice notes\n');
const clock = '2030-10-01T04:00:00.000Z';
const revision = 'ece88ae6d133099e7d7ab6cc9cebb5dafadae022';

async function createFixture() {
  const { homeworkBackend, admin, alice, bob, secondAdmin } =
    await import('../tests/homework-backend.mjs');
  const { db, as } = await homeworkBackend();
  const value = async (actor, call, params = []) =>
    (await as(actor, 'select ' + call + ' as value', params))[0].value;
  const scopes = async (actor) =>
    (await as(actor, 'select * from attendance_scopes()')).map(
      ({ name, students }) => [name, Number(students)],
    );
  try {
    await db.query(
      "update platform_roles set role='super_admin' where user_id=$1",
      [admin],
    );
    await db.query(
      "insert into auth.users values($1,'sa000005@foonyewsa.edu.my',$2)",
      [teacher, clock],
    );
    await db.query('insert into memberships(user_id) values($1)', [teacher]);
    await db.query(
      "update platform_roles set role='super_admin' where user_id=$1",
      [teacher],
    );
    await db.query(
      "insert into club_groups(id,name,state,teacher_id) values ($1,'Falcons','active',$2)",
      [group, teacher],
    );
    await db.query(
      'insert into group_students(group_id,user_id,leader) values ($1,$2,false),($1,$3,false)',
      [group, alice, secondAdmin],
    );
    await value(
      admin,
      "resource_save($1,0,$2,$3,'Vector worksheet',null,$4,$5)",
      [resource, group, resourceTitle, filename, file.toString('base64')],
    );
    await db.query('update learning_resources set updated_at=$1 where id=$2', [
      clock,
      resource,
    ]);
    await value(
      admin,
      "hw_save_assignment($1,0,$2,'Describe a vector.','2030-10-04T04:00:00Z',10,true,false,true,'selected',$3)",
      [assignment, assignmentTitle, [alice]],
    );
    await value(admin, 'daily_publish($1,1,1)', [assignment]);
    assert.equal(await value(admin, 'class_reach($1)', [group]), 3);

    const roles = {};
    roles.member = await scopes(alice);
    await db.query('update group_students set leader=true where user_id=$1', [
      alice,
    ]);
    roles.groupLeader = await scopes(alice);
    await db.query('update group_students set leader=false where user_id=$1', [
      alice,
    ]);
    roles.admin = await scopes(secondAdmin);
    roles.teach = await scopes(admin);
    for (const office of ['president', 'vice_president']) {
      await db.query('update platform_roles set office=$1 where user_id=$2', [
        office,
        admin,
      ]);
      roles[office] = await scopes(admin);
    }
    await db.query('update platform_roles set office=null where user_id=$1', [
      admin,
    ]);
    await db.query('delete from memberships where user_id=$1', [admin]);
    roles.noMembership = await scopes(admin);
    await db.query('insert into memberships(user_id) values($1)', [admin]);
    await db.query("update profiles set status='suspended' where id=$1", [
      admin,
    ]);
    roles.suspended = await scopes(admin);
    await db.query("update profiles set status='active' where id=$1", [admin]);
    assert.deepEqual(roles, {
      member: [],
      groupLeader: [],
      admin: [],
      teach: [['Big class', 3]],
      president: [
        ['Big class', 3],
        ['Falcons', 2],
      ],
      vice_president: [
        ['Big class', 3],
        ['Falcons', 2],
      ],
      noMembership: [],
      suspended: [],
    });
    const checkInCode = await value(
      teacher,
      "attendance_open($1,$2,'Workshop',10,2)",
      [attendanceSession, group],
    );
    await value(
      admin,
      "v2_assign($1,$2,$3,'Prepare the agenda for the next meeting.',now()+interval '2 days')",
      [committeeTask, alice, committeeTitle],
    );
    await value(
      teacher,
      "announcement_publish($1,$2,'Falcons notice','A note for the group.')",
      [announcementId, group],
    );
    await value(
      teacher,
      "class_event_save($1,$2,0,'Falcons meeting','Room 2','Bring notes','2030-10-02T08:00:00Z','2030-10-02T09:00:00Z',false)",
      [communityEvent, group],
    );
    await value(
      admin,
      "v2_publish_poll($1,'Choose a meeting day',array['Tuesday','Friday'],now()+interval '1 day')",
      [randomUUID()],
    );
    return {
      close: () => db.close(),
      checkInCode,
      accounts(name, params, reviewer) {
        const actor = reviewer ? admin : alice;
        if (name === 'hw_inbox')
          return value(actor, 'hw_inbox($1)', [params.p_page]);
        if (name === 'hw_preferences')
          return value(actor, 'hw_preferences($1,$2,$3)', [
            params.p_due,
            params.p_feedback,
            params.p_grading,
          ]);
        if (name === 'v2_submit_request')
          return value(actor, 'v2_submit_request($1,$2,$3)', [
            params.p_id,
            params.p_kind,
            params.p_description,
          ]);
        if (name === 'v2_request_change')
          return value(actor, 'v2_request_change($1,$2,$3)', [
            params.p_id,
            params.p_status,
            params.p_reply,
          ]);
        return value(actor, 'v2_board($1,$2)', [
          params.p_section,
          params.p_page,
        ]);
      },
      administration(name, params) {
        if (name === 'club_admin_panel')
          return value(admin, 'club_admin_panel($1,$2,$3,$4,$5)', [
            params.p_tab,
            params.p_search ?? '',
            params.p_filter ?? '',
            params.p_group ?? '',
            params.p_page ?? 0,
          ]);
        if (name === 'club_invite_issue')
          return value(admin, 'club_invite_issue()');
        if (name === 'club_invite_revoke')
          return value(admin, 'club_invite_revoke($1)', [params.p_id]);
        return value(admin, 'group_workspace()');
      },
      communityRead(name, params, inside) {
        const actor = inside ? alice : bob;
        if (name === 'attendance_list')
          return as(actor, 'select * from attendance_list($1,$2)', [
            params.p_history ?? false,
            params.p_page ?? 0,
          ]);
        if (name === 'attendance_check')
          return value(actor, 'attendance_check($1,$2)', [
            params.p_id,
            params.p_code,
          ]);
        if (name === 'v2_respond')
          return value(actor, 'v2_respond($1,$2,$3)', [
            params.p_id,
            params.p_choice,
            params.p_answer,
          ]);
        if (name === 'announcement_feed')
          return value(actor, 'announcement_feed($1,$2)', [
            params.p_page,
            params.p_preview,
          ]);
        if (name === 'class_announcements')
          return value(actor, 'class_announcements($1,$2,$3)', [
            params.p_page,
            params.p_preview,
            params.p_scope,
          ]);
        return value(actor, 'class_events_feed($1,$2,$3,$4,$5)', [
          params.p_scope,
          params.p_after,
          params.p_before,
          params.p_page,
          params.p_preview,
        ]);
      },
      navigationRead: (name, params) => {
        if (name === 'group_workspace')
          return value(alice, 'group_workspace()');
        if (name === 'v2_board')
          return value(alice, 'v2_board($1,$2)', [
            params.p_section,
            params.p_page,
          ]);
        if (name === 'attendance_panel')
          return value(alice, 'attendance_panel($1)', [params.p_id]);
      },
      roles,
      groupReach: 3,
      library: (inside, body) =>
        value(inside ? alice : bob, 'resource_library($1,$2,$3)', [
          body.p_search,
          body.p_page,
          body.p_id,
        ]),
      download: (inside, body) =>
        value(inside ? alice : bob, 'resource_download($1,$2)', [
          body.p_id,
          body.p_revision,
        ]),
      async teacherRpc(name, body) {
        const args = Object.entries(body).map(([key, value]) => [key, value]);
        const call =
          name +
          '(' +
          args.map(([key], i) => key + ' => $' + (i + 1)).join(',') +
          ')';
        if (name === 'daily_queue')
          return as(
            admin,
            'select * from ' + call,
            args.map(([, value]) => value),
          );
        return value(
          admin,
          call,
          args.map(([, value]) => value),
        );
      },
      async seedGrading(id) {
        for (const [actor, response] of [
          [alice, 'First sample answer'],
          [bob, 'Second sample answer'],
        ]) {
          await value(actor, "hw_save_draft($1,0,0,$2,'')", [id, response]);
          await value(actor, 'hw_submit($1,0,1,$2)', [id, randomUUID()]);
        }
      },
      async verifyGrading(id) {
        const reports = await Promise.all(
          [alice, bob].map((actor) => value(actor, 'hw_detail($1)', [id])),
        );
        assert.deepEqual(
          reports
            .map((detail) => detail.versions[0].events[0]?.feedback)
            .sort(),
          ['First returned feedback', 'Second returned feedback'],
        );
      },
      async homework(name, body) {
        switch (name) {
          case 'hw_summary':
            return value(alice, 'hw_summary()');
          case 'daily_list':
            return value(alice, 'daily_list($1,$2,$3,$4,$5)', [
              body.p_staff,
              body.p_scope,
              body.p_filter,
              body.p_search,
              body.p_page,
            ]);
          case 'hw_detail':
            return value(alice, 'hw_detail($1)', [body.p_id]);
          case 'hw_save_draft':
            return value(alice, 'hw_save_draft($1,$2,$3,$4,$5)', [
              body.p_id,
              body.p_base,
              body.p_revision,
              body.p_body,
              body.p_link,
            ]);
          case 'hw_submit':
            return value(alice, 'hw_submit($1,$2,$3,$4)', [
              body.p_id,
              body.p_base,
              body.p_revision,
              body.p_request,
            ]);
          default:
            throw Error('Unexpected homework RPC: ' + name);
        }
      },
    };
  } catch (error) {
    await db.close();
    throw error;
  }
}

module.exports = {
  createFixture,
  announcementId,
  communityEvent,
  committeeTask,
  committeeTitle,
  attendanceSession,
  resource,
  resourceTitle,
  file,
  filename,
  assignment,
  assignmentTitle,
  answer,
  clock,
  revision,
};
