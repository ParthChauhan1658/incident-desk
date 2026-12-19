require('dotenv').config();
if (process.env.DNS_SERVERS) {
  require('dns').setServers(process.env.DNS_SERVERS.split(','));
}
const mongoose = require('mongoose');
const User = require('../src/models/User');
const Service = require('../src/models/Service');
const Incident = require('../src/models/Incident');
const Alert = require('../src/models/Alert');

(async () => {
  await mongoose.connect(process.env.MONGO_URI);
  for (const Model of [User, Service, Incident, Alert]) {
    await Model.syncIndexes();
    const indexes = await Model.collection.indexes();
    console.log(Model.modelName, indexes.map((i) => ({
      name: i.name,
      unique: !!i.unique,
      partial: i.partialFilterExpression,
    })));
  }
  await mongoose.disconnect();
})();