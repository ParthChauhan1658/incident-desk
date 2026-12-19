const request = require('supertest');
const { app, startDB, stopDB, clearDB, signup, createService, sendAlert } = require('./helpers');
const Incident = require('../src/models/Incident');

let owner;
let service;
let id;

beforeAll(startDB);
afterAll(stopDB);
beforeEach(async () => {
  owner = await signup();
  service = await createService(owner);
  id = await openIncident(service);
});
afterEach(clearDB);

async function openIncident(target, fields) {
  const res = await sendAlert(target.ingestToken, fields).expect(201);
  return res.body.incidentId;
}

const act = (action, user = owner) => request(app).post(`/api/incidents/${id}/${action}`).set(user.auth);
const editPostmortem = (body, user = owner) =>
  request(app).put(`/api/incidents/${id}/postmortem`).set(user.auth).send(body);
const list = (query = {}, user = owner) => request(app).get('/api/incidents').query(query).set(user.auth);

test('acknowledge then resolve', async () => {
  const acked = await act('acknowledge');
  expect(acked.status).toBe(200);
  expect(acked.body.incident.status).toBe('acknowledged');
  expect(acked.body.incident.acknowledgedAt).toEqual(expect.any(String));

  const resolved = await act('resolve');
  expect(resolved.status).toBe(200);
  expect(resolved.body.incident.status).toBe('resolved');
  expect(resolved.body.incident.resolvedAt).toEqual(expect.any(String));
  expect(resolved.body.incident.timeline.map((entry) => entry.type)).toEqual(['triggered', 'acknowledged', 'resolved']);
});

test('acknowledging twice gives 409', async () => {
  await act('acknowledge').expect(200);

  const res = await act('acknowledge');

  expect(res.status).toBe(409);
  expect(res.body.error.code).toBe('INVALID_TRANSITION');
});

test('resolving a resolved incident gives 409', async () => {
  await act('resolve').expect(200);

  const res = await act('resolve');

  expect(res.status).toBe(409);
  expect(res.body.error.code).toBe('INVALID_TRANSITION');
});

test('two resolves at the same time give one 200 and one 409', async () => {
  const responses = await Promise.all([act('resolve'), act('resolve')]);

  expect(responses.map((res) => res.status).sort()).toEqual([200, 409]);

  const stored = await Incident.findById(id);
  expect(stored.timeline.filter((entry) => entry.type === 'resolved')).toHaveLength(1);
});

test('resolve creates a draft post-mortem', async () => {
  const res = await act('resolve');

  const { postmortem } = res.body.incident;
  expect(postmortem.status).toBe('draft');
  expect(postmortem.summary).toContain('CPU high');
  expect(postmortem.summary).toContain('1 alert(s)');
  expect(postmortem.impact).toBe('Severity: medium.');
});

test('editing the post-mortem before resolve gives 409', async () => {
  const res = await editPostmortem({ rootCause: 'Too early' });

  expect(res.status).toBe(409);
  expect(res.body.error.code).toBe('INVALID_TRANSITION');
});

test('setting the post-mortem to final adds one timeline entry, repeating it adds none', async () => {
  await act('resolve').expect(200);
  const finalized = (res) => res.body.incident.timeline.filter((entry) => entry.type === 'postmortem_finalized');

  const first = await editPostmortem({ status: 'final', rootCause: 'Bad deploy' });
  expect(first.status).toBe(200);
  expect(first.body.incident.postmortem).toMatchObject({ status: 'final', rootCause: 'Bad deploy' });
  expect(finalized(first)).toHaveLength(1);

  const second = await editPostmortem({ status: 'final' });
  expect(second.status).toBe(200);
  expect(finalized(second)).toHaveLength(1);
});

test('list filters by status, severity and service', async () => {
  const other = await createService(owner, { name: 'Worker' });
  const critical = await openIncident(other, { title: 'Disk full', severity: 'critical' });
  await act('resolve').expect(200);

  const ids = async (query) => (await list(query).expect(200)).body.incidents.map((incident) => incident._id);

  expect(await ids({ status: 'resolved' })).toEqual([id]);
  expect(await ids({ status: 'triggered' })).toEqual([critical]);
  expect(await ids({ severity: 'critical' })).toEqual([critical]);
  expect(await ids({ service: service._id })).toEqual([id]);
  expect(await ids({ service: other._id, status: 'resolved' })).toEqual([]);
});

test('list pages through the incidents', async () => {
  const second = await openIncident(service, { title: 'Disk full' });
  const third = await openIncident(service, { title: 'Memory high' });

  const page1 = await list({ limit: 2 }).expect(200);
  const page2 = await list({ limit: 2, page: 2 }).expect(200);

  expect(page1.body).toMatchObject({ page: 1, limit: 2, total: 3 });
  expect(page2.body).toMatchObject({ page: 2, limit: 2, total: 3 });
  expect(page1.body.incidents).toHaveLength(2);
  expect(page2.body.incidents).toHaveLength(1);
  // Each incident shows up exactly once
  const seen = [...page1.body.incidents, ...page2.body.incidents].map((incident) => incident._id);
  expect(seen.sort()).toEqual([id, second, third].sort());
});

test('another user gets 404 on every incident endpoint and sees an empty list', async () => {
  const stranger = await signup();
  const get = (path) => request(app).get(`/api/incidents/${id}${path}`).set(stranger.auth);

  await get('').expect(404);
  await get('/alerts').expect(404);
  await act('acknowledge', stranger).expect(404);
  await act('resolve', stranger).expect(404);
  await editPostmortem({ rootCause: 'x' }, stranger).expect(404);

  // Also 404 once resolved, when the owner could edit the post-mortem
  await act('resolve').expect(200);
  await editPostmortem({ rootCause: 'x' }, stranger).expect(404);
  await editPostmortem({ status: 'final' }, stranger).expect(404);

  const res = await list({}, stranger).expect(200);
  expect(res.body).toMatchObject({ incidents: [], total: 0 });
});
