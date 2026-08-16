const mongoose = require('mongoose');
const dotenv = require('dotenv');

process.on('uncaughtException', err => {
  console.log('UNCAUGHT EXCEPTION! 💥 Shutting down...');
  console.log(err.name, err.message);
  process.exit(1);
});

dotenv.config({ path: './config.env' });
const app = require('./app');
const User = require('./models/userModel');

const DB = process.env.DATABASE;

mongoose.connect(DB).then(async () => {
  console.log('DB connection successful!');

  // Bootstrap: create the first admin account automatically on a fresh
  // database, using the credentials from config.env, so there's always
  // a way to log in without a manual seed step.
  try {
    const existingAdmin = await User.findOne({ role: 'admin' });
    if (!existingAdmin && process.env.ADMIN_EMAIL && process.env.ADMIN_PASSWORD) {
      await User.create({
        name: 'Admin',
        email: process.env.ADMIN_EMAIL,
        password: process.env.ADMIN_PASSWORD,
        passwordConfirm: process.env.ADMIN_PASSWORD,
        role: 'admin'
      });
      console.log(`Admin account bootstrapped: ${process.env.ADMIN_EMAIL}`);
    }
  } catch (err) {
    console.log('Admin bootstrap skipped:', err.message);
  }
});

const port = process.env.PORT || 3000;
const server = app.listen(port, () => {
  console.log(`App running on port ${port}...`);
});

process.on('unhandledRejection', err => {
  console.log('UNHANDLED REJECTION! 💥 Shutting down...');
  console.log(err.name, err.message);
  server.close(() => {
    process.exit(1);
  });
});
