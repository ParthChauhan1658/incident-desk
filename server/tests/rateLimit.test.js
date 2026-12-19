// Its own file, so the limiter starts from zero and does not affect other tests
const { startDB, stopDB, signup, createService, sendAlert } = require('./helpers');

beforeAll(startDB);
afterAll(stopDB);

test('more than 120 alerts in a minute get 429 RATE_LIMITED', async () => {
  const service = await createService(await signup());

  // The first 120 are accepted
  for (let i = 0; i < 120; i += 1) {
    const res = await sendAlert(service.ingestToken);
    expect([200, 201]).toContain(res.status);
  }

  const res = await sendAlert(service.ingestToken);
  expect(res.status).toBe(429);
  expect(res.body.error.code).toBe('RATE_LIMITED');
});
