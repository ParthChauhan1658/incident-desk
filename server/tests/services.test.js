const request = require('supertest');
const { app, startDB, stopDB, clearDB, signup, createService, sendAlert } = require('./helpers');
const Service = require('../src/models/Service');
const Incident = require('../src/models/Incident');
const Alert = require('../src/models/Alert');

beforeAll(startDB);
afterAll(stopDB);
afterEach(clearDB);

test('another user gets 404 on get, update and delete', async () => {
  const owner = await signup();
  const other = await signup();
  const service = await createService(owner);
  const url = `/api/services/${service._id}`;

  await request(app).get(url).set(other.auth).expect(404);
  await request(app).put(url).set(other.auth).send({ name: 'Stolen' }).expect(404);
  await request(app).delete(url).set(other.auth).expect(404);

  // The service is still there and unchanged
  const stored = await Service.findById(service._id);
  expect(stored.name).toBe('API');
});

test('PUT cannot change the ingest token', async () => {
  const owner = await signup();
  const service = await createService(owner);

  const res = await request(app)
    .put(`/api/services/${service._id}`)
    .set(owner.auth)
    .send({ name: 'Renamed', ingestToken: 'chosen-by-client' });

  expect(res.status).toBe(200);
  expect(res.body.service.name).toBe('Renamed');
  expect(res.body.service.ingestToken).toBe(service.ingestToken);
});

test('rotate-token changes the token and the old one stops working', async () => {
  const owner = await signup();
  const service = await createService(owner);

  const res = await request(app).post(`/api/services/${service._id}/rotate-token`).set(owner.auth);
  expect(res.status).toBe(200);
  expect(res.body.ingestToken).not.toBe(service.ingestToken);

  const old = await sendAlert(service.ingestToken);
  expect(old.status).toBe(401);
  await sendAlert(res.body.ingestToken).expect(201);
});

test('deleting a service removes its incidents and alerts but not those of another service', async () => {
  const owner = await signup();
  const doomed = await createService(owner, { name: 'Doomed' });
  const kept = await createService(owner, { name: 'Kept' });
  await sendAlert(doomed.ingestToken).expect(201);
  await sendAlert(doomed.ingestToken).expect(200);
  await sendAlert(kept.ingestToken).expect(201);

  await request(app).delete(`/api/services/${doomed._id}`).set(owner.auth).expect(204);

  expect(await Service.countDocuments({ _id: doomed._id })).toBe(0);
  expect(await Incident.countDocuments({ service: doomed._id })).toBe(0);
  expect(await Alert.countDocuments({ service: doomed._id })).toBe(0);
  expect(await Incident.countDocuments({ service: kept._id })).toBe(1);
  expect(await Alert.countDocuments({ service: kept._id })).toBe(1);
});
