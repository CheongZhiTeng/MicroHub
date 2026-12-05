const assert = require('node:assert/strict');
const { routes } = require('../src/navigation/routes.ts');
const {
  assignment,
  announcementId,
  attendanceSession,
  committeeTitle,
  communityEvent,
  resource,
  resourceTitle,
} = require('./ux-baseline-fixture.cjs');

function urlPath(url) {
  return url.pathname.replace(/\/$/, '') || '/';
}

function navigationBrowser({ page, origin, basePath, email }) {
  const site = origin + basePath;
  const expected = (path) => (basePath + path).replace(/\/$/, '') || '/';
  const wait = (path) =>
    page.waitForURL((url) => urlPath(url) === expected(path));
  const heading = (name) => page.getByRole('heading', { name, exact: true });
  const button = (name) => page.getByRole('button', { name, exact: true });
  const link = (name) =>
    page.getByTestId('screen-content').getByRole('link', { name, exact: true });
  const protectedRoutes = Object.entries(routes).filter(
    ([, entry]) => !['public', 'development'].includes(entry.access),
  );
  const objectParams = {
    assignment: '?id=' + assignment + '&mode=receipt',
    'attendance-session': '?id=' + attendanceSession,
  };
  async function open(path) {
    // A standalone link begins in a fresh document, independent of the last
    // in-app action or a queued browser-history update from that scenario.
    await page.goto('about:blank');
    const response = await page.goto(site + path);
    assert.ok(response, 'Expected a document response for ' + path);
    assert.equal(response.status(), 200, path);
  }

  async function signIn() {
    await wait('/sign-in');
    await page.getByLabel('School email', { exact: true }).fill(email);
    await page.getByLabel('Password', { exact: true }).fill('Example123');
    await button('Sign in').click();
  }
  async function openAndSignIn(path, expectedPath) {
    await open(path);
    await signIn();
    await wait(expectedPath);
  }

  return {
    async guest() {
      for (const [path, title] of [
        ['/', 'Welcome back'],
        ['/sign-in/', 'Welcome back'],
        ['/register/', 'Join your club'],
        ['/recover/', 'Reset your password'],
        ['/design-system/', 'Welcome back'],
      ]) {
        await open(path);
        await heading(title).waitFor();
      }
      return protectedRoutes.length + 5;
    },
    async member() {
      await openAndSignIn('/learning/', '/learning');
      await heading('Learning').waitFor();
      await link('Resources').click();
      await button(resourceTitle).waitFor();
      await button(resourceTitle).click();
      await button('Download file').waitFor();
      const detail = page.url();
      assert.equal(new URL(detail).searchParams.get('id'), resource);
      await button('Back to resources').click();
      await button(resourceTitle).waitFor();
      await wait('/resources');
      await page.goForward();
      await page.waitForURL(detail);
      await button('Back to resources').click();
      await button(resourceTitle).waitFor();
      await page.goBack();
      await wait('/learning');
      await openAndSignIn('/resources/?id=' + resource, '/resources');
      await button('Back to resources').click();
      await page.waitForURL(
        (url) =>
          urlPath(url) === expected('/resources') &&
          !url.searchParams.has('id'),
      );

      await openAndSignIn('/community/', '/community');
      await heading('Community').waitFor();
      await link('Calendar').click();
      await heading('Calendar').waitFor();
      await page.getByText('Club calendar', { exact: true }).first().waitFor();
      await button('Back').click();
      await wait('/community');
      await openAndSignIn('/management/', '/management');
      await page
        .getByText('Administrator access is required.', { exact: true })
        .waitFor();
      await button('Back').click();
      await wait('/');
    },
    async signedIn() {
      for (const [id, { pathname }] of protectedRoutes) {
        const identity = page.waitForResponse((response) => {
          const url = new URL(response.url());
          return (
            url.pathname === '/rest/v1/profiles' &&
            url.searchParams.has('id') &&
            response.ok()
          );
        });
        await open(pathname + '/' + (objectParams[id] ?? ''));
        await page.waitForURL(
          (url) =>
            urlPath(url) === expected('/sign-in') &&
            url.searchParams.get('next') === id,
        );
        await signIn();
        await wait(pathname);
        await identity;
        await page.getByRole('heading').first().waitFor();
      }
      await openAndSignIn('/management/', '/management');
      await link('Review membership applications').click();
      await wait('/administration');
      await button('Back').click();
      await wait('/management');
      return protectedRoutes.length;
    },
    async editor() {
      await openAndSignIn(
        '/assignment-editor/?scope=big',
        '/assignment-editor',
      );
      const title = page.getByLabel('Title', { exact: true });
      await title.fill('Unsaved editor title');
      const footer = page.getByTestId('editor-actions');
      for (const width of [390, 820, 1280, 320, 390]) {
        await page.setViewportSize({ width, height: 700 });
        await footer
          .getByRole('button', { name: 'Save draft and preview' })
          .waitFor();
        assert.equal(await title.inputValue(), 'Unsaved editor title');
        const bounds = await footer.boundingBox();
        assert.ok(bounds && bounds.y >= 0 && bounds.y + bounds.height <= 700);
        assert.equal(await page.getByTestId('phone-navigation').count(), 0);
      }
    },
    async authorAndGrader(fixture) {
      const editor = page.url();
      await button('Review publication').click();
      await heading('Student preview').waitFor();
      assert.equal(
        page.url(),
        editor,
        'publication review stays in the editor',
      );
      await button('Continue editing').click();
      assert.equal(
        await page.getByLabel('Title', { exact: true }).inputValue(),
        'Unsaved editor title',
      );
      await button('Review publication').click();
      const publish = page.getByRole('button', {
        name: /^Publish to Big class · [0-9]+ people$/,
      });
      await publish.click();
      await wait('/assignment');
      const id = new URL(page.url()).searchParams.get('id');
      assert.ok(id);
      await fixture.seedGrading(id);
      await openAndSignIn(
        '/assignment/?id=' + id + '&mode=queue',
        '/assignment',
      );
      const feedback = page.getByLabel('Private feedback', { exact: true });
      for (const text of [
        'First returned feedback',
        'Second returned feedback',
      ]) {
        await feedback.fill(text);
        await button('Return and continue').click();
        await button('Confirm return').click();
        if (text === 'First returned feedback')
          await page
            .getByText('Second sample answer', { exact: true })
            .waitFor();
      }
      await page.getByText('No more work to grade.', { exact: true }).waitFor();
      await fixture.verifyGrading(id);
      assert.equal(new URL(page.url()).searchParams.get('mode'), 'queue');
      return true;
    },
    async administration(setRole) {
      setRole('admin');
      await openAndSignIn('/club-admin/?section=invites', '/club-admin');
      await page
        .getByText('Full administrator required.', { exact: true })
        .waitFor();
      await openAndSignIn('/groups/?view=manage', '/groups');
      await page
        .getByText('Full administrator required.', { exact: true })
        .waitFor();

      setRole('super_admin');
      await openAndSignIn('/club-admin/', '/club-admin');
      await link('Members').click();
      await page.waitForURL(
        (url) => url.searchParams.get('section') === 'members',
      );
      await page.getByRole('heading', { name: 'Alice', exact: true }).waitFor();
      await page
        .getByTestId('screen-content')
        .getByRole('button', { name: 'Manage member', exact: true })
        .first()
        .click();
      await page.getByText('New identity', { exact: true }).waitFor();
      await button('Cancel').click();
      await button('Back').click();

      await link('Invitations').click();
      await page.waitForURL(
        (url) => url.searchParams.get('section') === 'invites',
      );
      await button('New invitation').click();
      await button('Generate code').click();
      await button('Copy code').waitFor();
      await button('Done').click();
      await button('Revoke invitation').first().click();
      await page
        .getByRole('alertdialog')
        .getByRole('button', { name: 'Revoke invitation', exact: true })
        .click();
      await page.getByRole('radio', { name: 'Revoked', exact: true }).click();
      await page
        .getByRole('heading', { name: /^Revoked · / })
        .first()
        .waitFor();

      await openAndSignIn('/management/', '/management');
      await link('Group maintenance').click();
      await page
        .getByRole('heading', { name: 'Falcons', exact: true })
        .waitFor();
      await button('Create group').waitFor();
      await link('View group').click();
      await page.waitForURL(
        (url) => url.searchParams.has('scope') && !url.searchParams.has('view'),
      );
      await page
        .getByRole('heading', { name: 'Falcons', exact: true })
        .waitFor();
      await link('Assignments in this group').waitFor();
      assert.equal(await button('Create group').count(), 0);
      const group = new URL(page.url()).searchParams.get('scope');
      await button('Back to group maintenance').click();
      await page.waitForURL((url) => url.searchParams.get('view') === 'manage');
      assert.equal(new URL(page.url()).searchParams.get('scope'), group);
      await button('Create group').waitFor();
      return true;
    },
    async community(controls, fixture) {
      await openAndSignIn('/announcements/', '/announcements');
      await link('Falcons notice').click();
      await page.waitForURL(
        (url) => url.searchParams.get('id') === announcementId,
      );
      await page.getByText('A note for the group.', { exact: true }).waitFor();
      await button('Back').click();
      await link('Falcons notice').waitFor();

      await openAndSignIn('/calendar/?view=agenda&day=2030-10-02', '/calendar');
      await page.getByRole('radio', { name: 'Week', exact: true }).click();
      await page.waitForURL((url) => url.searchParams.get('view') === 'week');
      await button('Next week').press('Enter');
      await page.waitForURL(
        (url) => url.searchParams.get('day') === '2030-10-09',
      );
      await button('Previous week').click();
      await page.getByRole('radio', { name: 'Agenda', exact: true }).click();
      await page.getByRole('radio', { name: 'My group', exact: true }).click();
      await page.waitForURL((url) => url.searchParams.get('scope') === 'mine');
      await link('Open event').click();
      await page.waitForURL(
        (url) => url.searchParams.get('id') === communityEvent,
      );
      await page.getByText('Bring notes', { exact: true }).waitFor();
      await button('Back').click();
      await link('Open event').waitFor();
      assert.equal(new URL(page.url()).searchParams.get('day'), '2030-10-02');

      await openAndSignIn(
        '/events/?id=' + communityEvent + '&day=2030-10-01',
        '/events',
      );
      await page.getByText('Bring notes', { exact: true }).waitFor();

      await openAndSignIn('/attendance/', '/attendance');
      await button('Workshop').click();
      await page
        .getByLabel('Six-digit code', { exact: true })
        .fill(fixture.checkInCode);
      await button('Check in now').click();
      await page.getByText('Check-in recorded.', { exact: true }).waitFor();
      await button('Back to attendance').click();
      await wait('/attendance');
      await page
        .getByText('Checked in', { exact: true })
        .filter({ visible: true })
        .first()
        .waitFor();

      await openAndSignIn('/club-tools/?section=polls', '/club-tools');
      await page
        .getByRole('radio', { name: 'Open polls', exact: true })
        .click();
      await page.getByRole('radio', { name: 'Tuesday', exact: true }).click();
      await button('Submit response').click();
      await page
        .getByText('No polls or surveys on this page.', { exact: true })
        .waitFor();
      await page
        .getByRole('radio', { name: 'Participated', exact: true })
        .click();
      await page.getByText('Response submitted', { exact: true }).waitFor();

      await openAndSignIn('/club-tools/?section=tasks', '/club-tools');
      await page
        .getByRole('radio', { name: 'Assigned to me', exact: true })
        .click();
      await page.getByText(committeeTitle, { exact: true }).waitFor();
      assert.equal(
        await page.getByRole('radio', { name: 'Tasks I manage' }).count(),
        0,
      );

      controls.inside = false;
      await openAndSignIn(
        '/announcements/?id=' + announcementId,
        '/announcements',
      );
      await page
        .getByText('Announcement unavailable.', { exact: true })
        .waitFor();
      await openAndSignIn(
        '/events/?id=' + communityEvent + '&day=2030-10-02',
        '/events',
      );
      await page.getByText('Event unavailable.', { exact: true }).waitFor();
      controls.inside = true;
      return true;
    },
    async accounts(controls, setRole, profileReads) {
      await open(
        '/recover/#type=recovery&token_hash=expired_link_fixture_0001',
      );
      await page.waitForURL((url) => !url.hash);
      await button('Verify recovery link').click();
      await page
        .getByText(
          'This recovery link is invalid or expired. Request a new code.',
          { exact: true },
        )
        .waitFor();
      assert.equal(
        await page.getByLabel('New password', { exact: true }).count(),
        0,
      );
      await open('/profile/');
      await wait('/sign-in');

      await open(
        '/recover/#type=recovery&token_hash=valid_link_fixture_000001',
      );
      await page.waitForURL((url) => !url.hash);
      const before = profileReads();
      await button('Verify recovery link').click();
      await page
        .getByLabel('New password', { exact: true })
        .fill('DifferentExample123');
      assert.equal(profileReads(), before);
      await button('Save password and sign out').click();
      await wait('/sign-in');
      assert.equal(controls.passwordChanged, true);
      assert.equal(controls.recoverySignedOut, true);

      controls.pendingMembership = true;
      await openAndSignIn('/', '/');
      await page
        .getByRole('heading', { name: 'Membership under review', exact: true })
        .waitFor();
      await button('Check application status').waitFor();
      assert.equal(await button('Apply for membership').count(), 0);
      controls.pendingMembership = false;

      await openAndSignIn('/settings/', '/settings');
      await link('Notification preferences').click();
      await page.waitForURL(
        (url) => url.searchParams.get('view') === 'preferences',
      );
      await button('Deadline reminders · On').click();
      await button('Deadline reminders · Off').waitFor();
      await button('Deadline reminders · Off').click();
      await button('Deadline reminders · On').waitFor();
      await button('Back').click();
      await wait('/settings');
      await link('Privacy requests').click();
      await button('New privacy request').click();
      await page
        .getByRole('radio', { name: 'Request account deletion', exact: true })
        .click();
      await page
        .getByLabel('Details (optional)', { exact: true })
        .fill('Phase 9 verification request');
      await button('Submit request').click();
      await page
        .getByRole('alertdialog')
        .getByRole('button', { name: 'Submit request', exact: true })
        .click();
      await page
        .getByText('Request submitted for school review.', { exact: true })
        .waitFor();
      assert.equal(await button('Update request').count(), 0);

      setRole('super_admin');
      await openAndSignIn('/club-tools/?section=privacy', '/club-tools');
      await page
        .getByRole('radio', { name: 'School review queue', exact: true })
        .click();
      await page
        .getByLabel('Reply to requester', { exact: true })
        .fill('Please contact the school office.');
      await page
        .getByRole('radio', { name: 'Under review', exact: true })
        .click();
      await button('Update request').click();
      await page
        .getByText('School response · Please contact the school office.', {
          exact: true,
        })
        .waitFor();

      setRole('member');
      await openAndSignIn('/profile/', '/profile');
      await page
        .getByRole('heading', { name: 'Alex Tan', exact: true })
        .waitFor();
      await button('Sign out of this device').click();
      await wait('/sign-in');
      assert.equal(controls.localSignedOut, true);
      await page
        .getByLabel('School email', { exact: true })
        .fill('another@foonyewsa.edu.my');
      await page.getByLabel('Password', { exact: true }).fill('Example123');
      await button('Sign in').click();
      await wait('/');
      await page
        .getByText('Welcome back, Second account!', { exact: true })
        .waitFor();
      assert.equal(
        await page
          .getByText('Welcome back, Alex Tan!', { exact: true })
          .count(),
        0,
      );
      return true;
    },
    async continuation() {
      await open(
        '/assignment/?id=' + assignment + '&mode=receipt&search=private',
      );
      await wait('/sign-in');
      const login = new URL(page.url());
      assert.equal(login.searchParams.get('next'), 'assignment');
      assert.equal(login.searchParams.get('mode'), 'receipt');
      assert.equal(login.searchParams.has('search'), false);
      await signIn();
      await wait('/assignment');
      assert.equal(new URL(page.url()).searchParams.get('id'), assignment);
      assert.equal(new URL(page.url()).searchParams.get('mode'), 'receipt');
      await button('Back to assignments').click();
      await wait('/homework');
    },
  };
}
module.exports = { navigationBrowser };
