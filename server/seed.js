require('dotenv').config();
const mongoose = require('mongoose');
const connectDB = require('./config/db');
const User = require('./models/User');
const SearchHistory = require('./models/SearchHistory');
const SavedAlert = require('./models/SavedAlert');

async function seed() {
  await connectDB();

  await Promise.all([
    User.deleteMany({}),
    SearchHistory.deleteMany({}),
    SavedAlert.deleteMany({}),
  ]);

  const users = await User.create([
    {
      name: 'Admin User',
      email: 'admin@medresearch.local',
      password: 'Password123!',
      role: 'admin',
      profession: 'Platform Administrator',
    },
    {
      name: 'Dr. Elena Vance',
      email: 'doctor@medresearch.local',
      password: 'Password123!',
      role: 'doctor',
      profession: 'Internal Medicine',
    },
    {
      name: 'Alex Rivera, PharmD',
      email: 'pharmacist@medresearch.local',
      password: 'Password123!',
      role: 'pharmacist',
      profession: 'Clinical Pharmacist',
    },
    {
      name: 'Samira Patel',
      email: 'researcher@medresearch.local',
      password: 'Password123!',
      role: 'researcher',
      profession: 'Pharmacology PhD Student',
    },
  ]);

  const researcher = users[3];

  await SearchHistory.create([
    { user: researcher._id, type: 'drug', query: 'Metformin', resultCount: 5 },
    { user: researcher._id, type: 'paper', query: 'GLP-1 receptor agonists', resultCount: 42 },
    { user: researcher._id, type: 'trial', query: 'Type 2 Diabetes', resultCount: 15 },
  ]);

  await SavedAlert.create({
    user: researcher._id,
    topic: 'GLP-1 receptor agonists heart failure',
    emailDigest: false,
    active: true,
  });

  console.log('Seed complete! Demo accounts (password: Password123!):');
  users.forEach((u) => console.log(`  - ${u.role}: ${u.email}`));
  await mongoose.disconnect();
}

seed().catch((err) => {
  console.error(err);
  process.exit(1);
});
