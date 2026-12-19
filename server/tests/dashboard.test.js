const request = require('supertest');
const { app, startDB, stopDB, clearDB, signup, createService } = require('./helpers');
const Incident = require('../src/models/Incident');

beforeAll(startDB);
afterAll(stopDB);
afterEach(clearDB);

const start = new Date('2026-01-01T00:00:00Z');
const after = (minutes) => new Date(start.getTime() + minutes * 60000);

const summary = (user) => request(app).get('/api/dashboard/summary').set(user.auth);

// Saved straight through the model, so the timestamps are exact
function seed(service, user, fields) {
  return Incident.create({
    user: user.id,
    service: service._id,
    title: fields.fingerprint,
    firstSeenAt: start,
    ...fields,
  });
}

test('summary of a few known incidents', async () => {
  const owner = await signup();
  const service = await createService(owner);
  const add = (fields) => seed(service, owner.user, fields);

  await add({ fingerprint: 'a', status: 'triggered', severity: 'low', alertCount: 4 });
  await add({ fingerprint: 'b', status: 'acknowledged', severity: 'high', alertCount: 3, acknowledgedAt: after(10) });
  await add({
    fingerprint: 'c',
    status: 'resolved',
    severity: 'critical',
    alertCount: 2,
    acknowledgedAt: after(20),
    resolvedAt: after(60),
  });
  await add({ fingerprint: 'd', status: 'resolved', severity: 'medium', alertCount: 1, resolvedAt: after(30) });

  // Another user's incident must not be counted
  const stranger = await signup();
  const strangerService = await createService(stranger);
  await seed(strangerService, stranger.user, { fingerprint: 'e', severity: 'critical', alertCount: 100 });

  const res = await summary(owner);

  expect(res.status).toBe(200);
  expect(res.body).toEqual({
    openIncidents: 2,
    // Only open incidents are counted by severity
    bySeverity: { low: 1, medium: 0, high: 1, critical: 0 },
    totalIncidents: 4,
    totalAlerts: 10,
    avgMttaMinutes: 15, // (10 + 20) / 2
    avgMttrMinutes: 45, // (60 + 30) / 2
    noiseReductionPercent: 60, // 1 - 4 / 10
  });
});

test('summary with no incidents', async () => {
  const res = await summary(await signup());

  expect(res.body).toMatchObject({
    openIncidents: 0,
    totalIncidents: 0,
    totalAlerts: 0,
    avgMttaMinutes: null,
    avgMttrMinutes: null,
    noiseReductionPercent: 0,
  });
});
