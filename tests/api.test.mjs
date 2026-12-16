// End-to-end tests for the PHP API. They RESET the demo data first.
//   1. Start MySQL and the API:  php -S localhost:8000 backend/server.php
//   2. Run:                      npm run test:api      (or API_URL=http://host/path/api node tests/api.test.mjs)
import assert from 'node:assert/strict';

const API = process.env.API_URL ?? 'http://localhost:8000/api';
const PASSWORD = 'Demo@1234';
let passed = 0;
const failures = [];

/** A browser-like client: keeps its own session cookie. */
function client() {
  let cookie = '';
  const req = async (path, init = {}) => {
    const res = await fetch(`${API}/${path}`, { ...init, headers: { ...(init.headers ?? {}), ...(cookie ? { Cookie: cookie } : {}) } });
    const set = res.headers.get('set-cookie');
    if (set) cookie = set.split(';')[0];
    return { status: res.status, ...(await res.json()) };
  };
  return {
    get: (path) => req(path),
    post: (action, body = {}, headers = { 'X-Requested-With': 'MIUClubsHub' }) =>
      req(action, { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body) }),
    login: async function (email) {
      const r = await this.post('login', { email, password: PASSWORD, remember: false });
      assert.ok(r.ok, `login ${email}: ${r.error}`);
      return r;
    },
  };
}

async function test(name, fn) {
  try {
    await fn();
    passed++;
    console.log(`  ✓ ${name}`);
  } catch (e) {
    failures.push(name);
    console.log(`  ✗ ${name}\n      ${e.message.split('\n')[0]}`);
  }
}

const ok = (r) => assert.ok(r.ok, r.error);
const err = (r, text) => {
  assert.equal(r.ok, false, 'expected an error');
  if (text) assert.match(r.error, text);
};

const admin = client();
const student = client();
const manager = client(); // ACPC club manager
const other = client(); // a second student

console.log(`API: ${API}\n`);

await test('health check reaches the database', async () => {
  const r = await client().get('health');
  assert.equal(r.db, 'connected');
});

await test('reset demo data (admin)', async () => {
  await admin.login('student.activities@miuegypt.edu.eg').catch(() => {});
  let r = await admin.post('resetDemo');
  if (!r.ok) {
    // admin e-mail may differ: fall back to the demo login
    ok(await admin.post('demoLogin', { userId: 'u_admin' }));
    r = await admin.post('resetDemo');
  }
  ok(r);
  ok(await admin.post('demoLogin', { userId: 'u_admin' }));
});

console.log('\nSecurity');
await test('POST without the CSRF header is refused', async () => {
  const r = await client().post('login', { email: 'x', password: 'y' }, {});
  assert.equal(r.status, 403);
});
await test('wrong password is rejected with a generic message', async () => {
  err(await client().post('login', { email: 'laila2404517@miuegypt.edu.eg', password: 'nope' }), /doesn’t match/);
});
await test('password hashes are never sent to the browser', async () => {
  const r = await admin.get('state');
  assert.ok(r.data.users.every((u) => u.password === ''));
  assert.ok(!JSON.stringify(r.data).includes('$2y$'));
});
await test('a student cannot use club-manager or admin actions', async () => {
  await student.login('laila2404517@miuegypt.edu.eg');
  err(await student.post('createPost', { input: { clubId: 'acpc', type: 'general', text: 'Not allowed to post this', images: [] } }), /club you manage/);
  err(await student.post('setUserStatus', { id: 's_100', status: 'suspended' }), /Student Activities Office/);
});
await test('a club manager cannot manage another club', async () => {
  await manager.post('demoLogin', { userId: 'u_clubadmin' });
  err(await manager.post('createPost', { input: { clubId: 'tuners', type: 'general', text: 'Posting for another club', images: [] } }), /club you manage/);
});
await test('students only receive their own applications and notifications', async () => {
  const r = await student.get('state');
  assert.ok(r.data.applications.every((a) => a.userId === 'u_student'));
  assert.ok(r.data.notifications.every((n) => n.userId === 'u_student'));
});
await test('too many failed logins lock the address for 15 minutes', async () => {
  const c = client();
  for (let i = 0; i < 5; i++) await c.post('login', { email: 'nobody@miuegypt.edu.eg', password: 'bad' });
  err(await c.post('login', { email: 'nobody@miuegypt.edu.eg', password: 'bad' }), /Too many/);
});

console.log('\nAccounts (SR-01, SR-02, UR-01)');
// Student e-mails: name + 2-digit entry year + 5 digits. The 7 digits are the student ID.
const yy = String(new Date().getFullYear() % 100).padStart(2, '0');
const newId = `${yy}${String(Date.now()).slice(-5)}`;
const email = `tester${newId}@miuegypt.edu.eg`;
await test('sign-up only accepts university e-mails', async () => {
  err(await client().post('register', { name: 'Test User', email: 'someone@gmail.com', studentId: '', faculty: 'Engineering', year: 'Year 5', password: 'Strong#123' }), /MIU student e-mail/);
});
await test('sign-up needs the student e-mail format nameYYNNNNN', async () => {
  const reg = (e) => client().post('register', { name: 'Test User', email: e, studentId: '', faculty: 'Engineering', year: 'Year 1', password: 'Strong#123' });
  for (const bad of ['test.user@miuegypt.edu.eg', 'kareem240146@miuegypt.edu.eg', 'kareem24014690@miuegypt.edu.eg', '2401469@miuegypt.edu.eg', 'kareem.2401469@miuegypt.edu.eg']) {
    err(await reg(bad), /7-digit student ID/);
  }
});
await test('sign-up checks the entry year in the e-mail', async () => {
  const reg = (e) => client().post('register', { name: 'Test User', email: e, studentId: '', faculty: 'Engineering', year: 'Year 1', password: 'Strong#123' });
  err(await reg('kareem1401469@miuegypt.edu.eg'), /year in your e-mail/);
  err(await reg(`kareem${String((Number(yy) + 1) % 100).padStart(2, '0')}01469@miuegypt.edu.eg`), /year in your e-mail/);
});
await test('sign-up rejects weak passwords', async () => {
  err(await client().post('register', { name: 'Test User', email, studentId: '', faculty: 'Engineering', year: 'Year 5', password: 'short' }), /8 characters/);
});
await test('sign-up creates an inactive account and sends an activation e-mail', async () => {
  ok(await other.post('register', { name: 'Test Student', email, studentId: `T${Date.now()}`, faculty: 'Engineering', year: 'Year 5', password: 'Strong#123' }));
  err(await other.post('login', { email, password: 'Strong#123' }), /NOT_ACTIVATED/);
});
await test('a second e-mail with the same student ID is refused', async () => {
  err(await client().post('register', { name: 'Copy Cat', email: `someone${newId}@miuegypt.edu.eg`, studentId: '', faculty: 'Engineering', year: 'Year 1', password: 'Strong#123' }), /student ID .* already exists/);
});
await test('duplicate e-mail is refused', async () => {
  err(await client().post('register', { name: 'Test Student', email, studentId: '', faculty: 'Engineering', year: 'Year 5', password: 'Strong#123' }), /already exists/);
});
await test('activation link from the inbox activates and logs in', async () => {
  const box = await other.get(`mailbox?to=${encodeURIComponent(email)}`);
  const link = box.value.find((m) => m.link?.startsWith('/activate/')).link;
  const r = await other.post('activateAccount', { token: link.split('/').pop() });
  ok(r);
  assert.ok(r.userId);
  assert.equal(r.data.users.find((u) => u.id === r.userId).studentId, newId, 'student ID is taken from the e-mail');
  err(await client().post('activateAccount', { token: link.split('/').pop() }), /invalid/);
});
await test('password reset link changes the password', async () => {
  ok(await client().post('requestPasswordReset', { email }));
  const box = await client().get(`mailbox?to=${encodeURIComponent(email)}`);
  const token = box.value.find((m) => m.link?.startsWith('/reset/')).link.split('/').pop();
  ok(await client().post('resetPassword', { token, password: 'Another#456' }));
  ok(await client().post('login', { email, password: 'Another#456' }));
  err(await client().post('resetPassword', { token, password: 'Third#7890' }), /invalid/);
});
await test('change password needs the current password', async () => {
  err(await other.post('changePassword', { current: 'wrong', next: 'Brand#New1' }), /incorrect/);
});

console.log('\nPosts & clubs');
let postId;
await test('club manager publishes a post; members are notified', async () => {
  const r = await manager.post('createPost', { input: { clubId: 'acpc', type: 'announcement', text: 'Training resumes on Sunday in Lab 2.', images: [], pinned: false } });
  ok(r);
  postId = r.value;
  assert.ok(r.data.posts.some((p) => p.id === postId));
});
await test('like toggles and the count follows', async () => {
  const before = (await student.get('state')).data.posts.find((p) => p.id === postId).likes;
  const r = await student.post('toggleLike', { postId });
  assert.equal(r.data.posts.find((p) => p.id === postId).likes, before + 1);
  const r2 = await student.post('toggleLike', { postId });
  assert.equal(r2.data.posts.find((p) => p.id === postId).likes, before);
});
await test('comments are validated and saved', async () => {
  err(await student.post('addComment', { postId, text: '   ' }), /Write something/);
  const r = await student.post('addComment', { postId, text: 'See you there!' });
  ok(r);
  assert.ok(r.data.posts.find((p) => p.id === postId).comments.some((c) => c.text === 'See you there!'));
});
await test('save a post', async () => {
  const r = await student.post('toggleSave', { postId });
  assert.deepEqual(r.data.posts.find((p) => p.id === postId).savedBy, ['u_student']);
});

console.log('\nRecruitment (SR-11 … SR-16)');
let appId;
await test('application is checked against the club form (required answers)', async () => {
  err(await other.post('submitApplication', { input: { clubId: 'warsha', name: 'Test Student', email, studentId: 'T1', faculty: 'Engineering', year: 'Year 5', department: 'Drawing', answers: {} } }));
});
await test('student saves a draft, then submits; managers are notified', async () => {
  const state = (await other.get('state')).data;
  const club = state.clubs.find((c) => c.id === 'warsha');
  const answers = Object.fromEntries(
    club.recruitment.form.map((f) => [f.id, f.type === 'choice' ? f.options[0] : f.type === 'number' ? '3' : f.type === 'date' ? '2024-01-01' : f.type === 'file' ? { name: 'cv.pdf', size: 1000, type: 'application/pdf' } : 'My answer']),
  );
  ok(await other.post('saveDraft', { clubId: 'warsha', department: club.recruitment.departments[0], answers }));
  const r = await other.post('submitApplication', { input: { clubId: 'warsha', name: 'Test Student', email, studentId: 'T1', faculty: 'Engineering', year: 'Year 5', department: club.recruitment.departments[0], answers } });
  ok(r);
  appId = r.value;
  assert.equal(r.data.drafts.length, 0, 'draft removed after submitting');
  err(await other.post('submitApplication', { input: { clubId: 'warsha', name: 'x', email, studentId: 'T1', faculty: 'E', year: 'Y', department: club.recruitment.departments[0], answers } }), /already have an application/);
});
const warsha = client();
await test('Warsha manager creates interview slots (no duplicates)', async () => {
  ok(await warsha.post('demoLogin', { userId: 'u_mgr_warsha' }));
  const d = new Date(Date.now() + 5 * 86400000);
  const date = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const input = { clubId: 'warsha', date, startTime: '16:00', durationMin: 20, gapMin: 5, count: 3, mode: 'online', location: 'Google Meet', meetingLink: 'https://meet.google.com/', contactPerson: 'Omar', contactEmail: 'warsha@miuegypt.edu.eg', instructions: '' };
  const r = await warsha.post('createSlots', { input });
  ok(r);
  assert.equal(r.value, 3);
  err(await warsha.post('createSlots', { input }), /already exist/);
});
await test('manager invites; student books one slot; a slot cannot be double-booked', async () => {
  ok(await warsha.post('inviteToInterview', { id: appId }));
  const slots = (await other.get('state')).data.interviewSlots.filter((s) => s.clubId === 'warsha' && !s.bookedBy && s.startTime === '16:00');
  ok(await other.post('bookSlot', { appId, slotId: slots[0].id }));
  // Laila has no Warsha invitation, so she can't take it
  err(await student.post('bookSlot', { appId, slotId: slots[0].id }), /invites you/);
  err(await warsha.post('deleteSlot', { slotId: slots[0].id }), /already booked/);
});
await test('interview result: score validated, acceptance creates membership', async () => {
  err(await warsha.post('recordInterviewResult', { id: appId, score: 11, decision: 'accepted', note: '' }), /between 0 and 10/);
  const r = await warsha.post('recordInterviewResult', { id: appId, score: 8.5, decision: 'accepted', note: 'Great portfolio' });
  ok(r);
  const s = (await other.get('state')).data;
  assert.ok(s.memberships.some((m) => m.clubId === 'warsha' && m.userId === r.data.applications.find((a) => a.id === appId).userId));
  assert.equal(s.applications.find((a) => a.id === appId).status, 'accepted');
  assert.ok(s.notifications.some((n) => /updated your application/.test(n.title)));
});

console.log('\nEvents (SR-05 … SR-10, SR-21)');
let evId;
await test('event validation (end after start, future date)', async () => {
  const start = new Date(Date.now() + 3 * 86400000);
  err(await manager.post('createEvent', { input: { clubId: 'acpc', title: 'Bad event', type: 'Workshop', summary: 'A short summary', description: 'x'.repeat(40), image: '', start: start.toISOString(), end: start.toISOString(), location: 'Lab', capacity: 2, registrationDeadline: start.toISOString(), schedule: [], allowCancel: true } }), /End time/);
});
await test('manager creates an event with capacity 1', async () => {
  const start = new Date(Date.now() + 3 * 86400000);
  const end = new Date(start.getTime() + 2 * 3600000);
  const r = await manager.post('createEvent', { input: { clubId: 'acpc', title: 'Tiny Workshop', type: 'Workshop', summary: 'Only one seat available', description: 'A very small workshop to test the waiting list rules.', image: '', start: start.toISOString(), end: end.toISOString(), location: 'Lab 2', capacity: 1, registrationDeadline: start.toISOString(), schedule: [{ time: '10:00', title: 'Intro' }], allowCancel: true } });
  ok(r);
  evId = r.value;
});
await test('register; full event refuses; waiting list; cancel promotes the next student', async () => {
  ok(await student.post('registerEvent', { eventId: evId }));
  err(await student.post('registerEvent', { eventId: evId }), /already registered/);
  err(await other.post('registerEvent', { eventId: evId }), /full/);
  const w = await other.post('joinWaitlist', { eventId: evId });
  ok(w);
  assert.equal(w.value, 1);
  ok(await student.post('cancelRegistration', { eventId: evId }));
  const s = (await other.get('state')).data;
  const ev = s.events.find((e) => e.id === evId);
  assert.equal(ev.registrations.length, 1);
  assert.equal(ev.waitlist.length, 0);
  assert.ok(s.notifications.some((n) => /You got a spot/.test(n.title)));
});
await test('capacity cannot drop below registrations', async () => {
  err(await manager.post('updateEvent', { id: evId, patch: { capacity: 0 } }), /Capacity/);
});
await test('confirm attendance, check-in, then cancel the event notifies attendees', async () => {
  ok(await other.post('confirmAttendance', { eventId: evId }));
  const otherId = (await other.get('state')).userId;
  ok(await manager.post('toggleAttendance', { eventId: evId, studentId: otherId }));
  ok(await manager.post('cancelEvent', { id: evId }));
  const s = (await other.get('state')).data;
  assert.equal(s.events.find((e) => e.id === evId).status, 'cancelled');
  assert.ok(s.notifications.some((n) => /Event cancelled/.test(n.title)));
  err(await student.post('registerEvent', { eventId: evId }), /cancelled/);
});

console.log('\nAdministration & notifications');
// A real 1x1 PNG, sent the way the browser sends a chosen file.
const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
let uploaded;

await test('every club has quiz tags (the five original clubs keep their quiz match)', async () => {
  const clubs = (await student.get('state')).data.clubs;
  const tags = Object.fromEntries(clubs.map((c) => [c.id, c.quizTags]));
  assert.deepEqual(tags, { utopia: ['organizing'], theatre: ['performing'], warsha: ['art'], acpc: ['coding'], tuners: ['music'] });
  assert.ok(clubs.every((c) => c.quizReason));
});
await test('role limits: admin cannot post; managers cannot register, join a waitlist or take the quiz', async () => {
  err(await admin.post('createPost', { input: { clubId: 'acpc', type: 'announcement', text: 'Admin announcement here', images: [] } }), /own manager/);
  const upcoming = (await manager.get('state')).data.events.find((e) => e.status === 'active' && new Date(e.start) > new Date());
  err(await manager.post('registerEvent', { eventId: upcoming.id }), /students/);
  err(await manager.post('joinWaitlist', { eventId: upcoming.id }), /students/);
  err(await manager.post('saveQuizResult', { result: { answers: {}, scores: {}, takenAt: new Date().toISOString() } }), /students/);
});
await test('image upload: managers upload real images; students and fake images are refused', async () => {
  err(await student.post('uploadImage', { data: PNG }), /club managers/);
  err(await manager.post('uploadImage', { data: 'data:image/png;base64,' + Buffer.from('<svg onload=alert(1)>').toString('base64') }), /JPG, PNG/);
  err(await manager.post('uploadImage', { data: 'data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=' }), /JPG, PNG/);
  const r = await manager.post('uploadImage', { data: PNG });
  ok(r);
  uploaded = r.value;
  assert.match(uploaded, /^api\/media\?f=[a-f0-9]{24}\.png$/);
  const img = await fetch(`${API}/media?f=${uploaded.split('f=')[1]}`);
  assert.equal(img.headers.get('content-type'), 'image/png');
  assert.equal((await fetch(`${API}/media?f=../config.php`)).status, 404);
});
await test('a post can carry an uploaded image', async () => {
  const r = await manager.post('createPost', { input: { clubId: 'acpc', type: 'gallery', text: 'Photos from training day', images: [uploaded] } });
  ok(r);
  assert.deepEqual(r.data.posts.find((p) => p.id === r.value).images, [uploaded]);
});
await test('admin adds a club with a logo and description; others cannot', async () => {
  const input = { name: 'Test Club', shortName: 'Test', category: 'Academic & Professional', tagline: 'Created by the API tests.', description: 'A temporary club created by the automated tests and removed when they finish.', mission: '', joinMode: 'application', founded: new Date().getFullYear(), logo: uploaded, quizTags: ['coding'], quizReason: 'Test reason.' };
  err(await manager.post('createClub', { input }), /Student Activities Office|administrator/i);
  err(await admin.post('createClub', { input: { ...input, logo: '' } }), /logo/);
  err(await admin.post('createClub', { input: { ...input, logo: 'https://example.com/logo.png' } }), /logo/);
  err(await admin.post('createClub', { input: { ...input, description: 'Too short' } }), /30 characters/);
  err(await admin.post('createClub', { input: { ...input, quizTags: ['hacking'] } }), /quiz interest/);
  const r = await admin.post('createClub', { input });
  ok(r);
  const club = r.data.clubs.find((c) => c.id === r.value);
  assert.equal(club.logo, uploaded);
  assert.equal(club.description, input.description);
  assert.equal(club.approval, 'approved');
  assert.deepEqual(club.quizTags, ['coding']);
  assert.equal(club.quizReason, input.quizReason);
  err(await admin.post('createClub', { input }), /already exists/);
  // Students see it too.
  assert.ok((await student.get('state')).data.clubs.some((c) => c.id === r.value));
});
await test('admin suspends a student, who can no longer log in', async () => {
  const otherId = (await other.get('state')).userId;
  ok(await admin.post('setUserStatus', { id: otherId, status: 'suspended' }));
  err(await client().post('login', { email, password: 'Another#456' }), /deactivated/);
  const r = await other.get('state');
  assert.equal(r.userId, null, 'existing session is ended');
  ok(await admin.post('setUserStatus', { id: otherId, status: 'active' }));
});
await test('admin sees the activity log; students do not', async () => {
  assert.ok((await admin.get('state')).data.activity.length > 0);
  assert.equal((await student.get('state')).data.activity.length, 0);
});
await test('mark all notifications read', async () => {
  const r = await student.post('markAllRead');
  assert.ok(r.data.notifications.every((n) => n.read));
});
await test('logout ends the session', async () => {
  ok(await student.post('logout'));
  assert.equal((await student.get('state')).userId, null);
});

// Leave the original demo data behind (removes the test club, uploads' posts, etc.).
await test('reset the demo data after the tests', async () => {
  const c = client();
  await c.post('demoLogin', { userId: 'u_admin' });
  ok(await c.post('resetDemo'));
  assert.ok(!(await c.get('state')).data.clubs.some((x) => x.name === 'Test Club'));
});

console.log(`\n${passed} passed, ${failures.length} failed`);
if (failures.length) process.exit(1);
