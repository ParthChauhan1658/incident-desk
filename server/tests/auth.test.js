const request = require('supertest');
const { app, startDB, stopDB, clearDB } = require('./helpers');

beforeAll(startDB);
afterAll(stopDB);
afterEach(clearDB);

const ada = { name: 'Ada', email: 'ada@example.com', password: 'password123' };

const signup = (body = ada) => request(app).post('/api/auth/signup').send(body);
const login = (body) => request(app).post('/api/auth/login').send(body);

test('signup returns a token and the user without the password', async () => {
  const res = await signup();

  expect(res.status).toBe(201);
  expect(res.body.token).toEqual(expect.any(String));
  expect(res.body.user).toEqual({ id: expect.any(String), name: 'Ada', email: 'ada@example.com' });
});

test('signup with a taken email gives 409, ignoring letter case', async () => {
  await signup().expect(201);

  const res = await signup({ ...ada, email: 'ADA@example.com' });

  expect(res.status).toBe(409);
  expect(res.body.error.code).toBe('EMAIL_TAKEN');
});

test('login returns a token that works on /me', async () => {
  await signup().expect(201);

  const res = await login({ email: ada.email, password: ada.password });
  expect(res.status).toBe(200);

  const me = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${res.body.token}`);
  expect(me.status).toBe(200);
  expect(me.body.user.email).toBe(ada.email);
});

test('login with a wrong password gives 401', async () => {
  await signup().expect(201);

  const res = await login({ email: ada.email, password: 'wrong-password' });

  expect(res.status).toBe(401);
  expect(res.body.error.code).toBe('INVALID_CREDENTIALS');
});

test('/me without a token gives 401', async () => {
  const res = await request(app).get('/api/auth/me');

  expect(res.status).toBe(401);
  expect(res.body.error.code).toBe('UNAUTHORIZED');
});

test('an invalid body gives 400', async () => {
  const res = await signup({ name: '', email: 'not-an-email', password: 'short' });

  expect(res.status).toBe(400);
  expect(res.body.error.code).toBe('VALIDATION_ERROR');
});
