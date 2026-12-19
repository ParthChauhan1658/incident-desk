// This file must stay under 120 ingest requests, or the rate limiter starts answering 429
const request = require('supertest');
const { app, startDB, stopDB, clearDB, signup, createService, sendAlert } = require('./helpers');
const Incident = require('../src/models/Incident');
const Alert = require('../src/models/Alert');

let owner;
let service;

beforeAll(startDB);
afterAll(stopDB);
beforeEach(async () => {
  owner = await signup();
  service = await createService(owner);
});
afterEach(clearDB);

test('5 identical alerts give 1 incident with 5 alerts', async () => {
  const first = await sendAlert(service.ingestToken);
  expect(first.status).toBe(201);
  expect(first.body).toMatchObject({ created: true, alertCount: 1 });

  for (let i = 2; i <= 5; i += 1) {
    const res = await sendAlert(service.ingestToken);
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ created: false, alertCount: i, incidentId: first.body.incidentId });
  }

  const incidents = await Incident.find();
  expect(incidents).toHaveLength(1);
  expect(incidents[0].alertCount).toBe(5);
  expect(await Alert.countDocuments({ incident: incidents[0]._id })).toBe(5);
});

test('a different title gives a new incident', async () => {
  await sendAlert(service.ingestToken).expect(201);
  await sendAlert(service.ingestToken, { title: 'Disk full' }).expect(201);

  expect(await Incident.countDocuments()).toBe(2);
});

test('the same title on another service gives a separate incident', async () => {
  const second = await createService(owner, { name: 'Worker' });
  await sendAlert(service.ingestToken).expect(201);
  await sendAlert(second.ingestToken).expect(201);

  expect(await Incident.countDocuments({ service: service._id })).toBe(1);
  expect(await Incident.countDocuments({ service: second._id })).toBe(1);
});

test('10 identical alerts at the same time give exactly 1 incident', async () => {
  const responses = await Promise.all(Array.from({ length: 10 }, () => sendAlert(service.ingestToken)));

  const statuses = responses.map((res) => res.status).sort();
  expect(statuses).toEqual([200, 200, 200, 200, 200, 200, 200, 200, 200, 201]);

  const incidents = await Incident.find();
  expect(incidents).toHaveLength(1);
  expect(incidents[0].alertCount).toBe(10);
  expect(await Alert.countDocuments({ incident: incidents[0]._id })).toBe(10);
});

test('an identical alert after resolve opens a new incident', async () => {
  const first = await sendAlert(service.ingestToken).expect(201);
  await request(app).post(`/api/incidents/${first.body.incidentId}/resolve`).set(owner.auth).expect(200);

  const second = await sendAlert(service.ingestToken);

  expect(second.status).toBe(201);
  expect(second.body.incidentId).not.toBe(first.body.incidentId);
  expect(second.body.alertCount).toBe(1);
});

test('a higher severity raises the incident severity and a lower one does not', async () => {
  const first = await sendAlert(service.ingestToken, { severity: 'medium' }).expect(201);
  const severity = async () => (await Incident.findById(first.body.incidentId)).severity;

  await sendAlert(service.ingestToken, { severity: 'critical' }).expect(200);
  expect(await severity()).toBe('critical');

  await sendAlert(service.ingestToken, { severity: 'low' }).expect(200);
  expect(await severity()).toBe('critical');
});

test('a bad token gives 401', async () => {
  const res = await sendAlert('not-a-real-token');

  expect(res.status).toBe(401);
  expect(res.body.error.code).toBe('INVALID_TOKEN');
});

test('a bad body gives 400 and stores nothing', async () => {
  const res = await sendAlert(service.ingestToken, { title: '', severity: 'urgent' });

  expect(res.status).toBe(400);
  expect(res.body.error.code).toBe('VALIDATION_ERROR');
  expect(await Incident.countDocuments()).toBe(0);
  expect(await Alert.countDocuments()).toBe(0);
});

test('parallel alerts never leave a lower severity than the highest one', async () => {
  // A race shows up only some of the time, so repeat it with a new incident each round
  for (let round = 0; round < 5; round += 1) {
    const title = `Race ${round}`;
    const first = await sendAlert(service.ingestToken, { title, severity: 'medium' }).expect(201);

    await Promise.all([
      sendAlert(service.ingestToken, { title, severity: 'high' }),
      sendAlert(service.ingestToken, { title, severity: 'critical' }),
      sendAlert(service.ingestToken, { title, severity: 'high' }),
      sendAlert(service.ingestToken, { title, severity: 'critical' }),
    ]);

    const incident = await Incident.findById(first.body.incidentId);
    expect(incident.severity).toBe('critical');
    expect(incident.alertCount).toBe(5);
  }
});
