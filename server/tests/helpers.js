// Set before the app is used. No .env file is loaded by the tests.
process.env.JWT_SECRET = 'test-secret';

const mongoose = require('mongoose');
const request = require('supertest');
const { MongoMemoryServer } = require('mongodb-memory-server');
const app = require('../src/app');
const User = require('../src/models/User');
const Service = require('../src/models/Service');
const Incident = require('../src/models/Incident');

let mongo;
let userCount = 0;

async function startDB() {
  mongo = await MongoMemoryServer.create({ instance: { launchTimeout: 30000 } });
  // The MongoDB driver loads "os" with import(), which Jest cannot run, so we pass it in
  await mongoose.connect(mongo.getUri(), { runtimeAdapters: { os: require('os') } });
  // Wait for the unique indexes, the duplicate checks depend on them
  await Promise.all([User.init(), Service.init(), Incident.init()]);
}

async function stopDB() {
  await mongoose.disconnect();
  if (mongo) await mongo.stop();
}

// Removes the documents but keeps the indexes
async function clearDB() {
  const collections = Object.values(mongoose.connection.collections);
  await Promise.all(collections.map((collection) => collection.deleteMany({})));
}

// Signs up a new user and returns the token, the user and the auth header
async function signup() {
  userCount += 1;
  const res = await request(app)
    .post('/api/auth/signup')
    .send({ name: `User ${userCount}`, email: `user${userCount}@example.com`, password: 'password123' })
    .expect(201);
  return { token: res.body.token, user: res.body.user, auth: { Authorization: `Bearer ${res.body.token}` } };
}

async function createService(owner, fields = {}) {
  const res = await request(app)
    .post('/api/services')
    .set(owner.auth)
    .send({ name: 'API', ...fields })
    .expect(201);
  return res.body.service;
}

function sendAlert(ingestToken, fields = {}) {
  return request(app)
    .post(`/api/ingest/${ingestToken}`)
    .send({ title: 'CPU high', severity: 'medium', source: 'monitor', ...fields });
}

module.exports = { app, startDB, stopDB, clearDB, signup, createService, sendAlert };
