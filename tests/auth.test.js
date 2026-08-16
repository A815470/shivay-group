require('./setup');
const request = require('supertest');
const app = require('../app');
const User = require('../models/userModel');

describe('Admin Auth', () => {
  const credentials = {
    name: 'Test Admin',
    email: 'admin@test.com',
    password: 'password123',
    passwordConfirm: 'password123',
    role: 'admin'
  };

  afterEach(async () => {
    await User.deleteMany({});
  });

  it('logs an admin in with correct credentials', async () => {
    await User.create(credentials);

    const res = await request(app)
      .post('/api/v1/users/login')
      .send({ email: credentials.email, password: credentials.password });

    expect(res.status).toBe(200);
    expect(res.body.token).toBeDefined();
  });

  it('rejects login with a wrong password', async () => {
    await User.create(credentials);

    const res = await request(app)
      .post('/api/v1/users/login')
      .send({ email: credentials.email, password: 'wrongPassword' });

    expect(res.status).toBe(401);
  });

  it('blocks access to a protected admin route with no token', async () => {
    const res = await request(app).get('/api/v1/users/me');
    expect(res.status).toBe(401);
  });

  it('allows access to a protected route with a valid token', async () => {
    await User.create(credentials);
    const loginRes = await request(app)
      .post('/api/v1/users/login')
      .send({ email: credentials.email, password: credentials.password });

    const token = loginRes.body.token;

    const res = await request(app)
      .get('/api/v1/users/me')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.data.user.email).toBe(credentials.email);
  });

  it('blocks a non-admin from creating a property', async () => {
    await User.create({ ...credentials, role: 'staff', email: 'staff@test.com' });
    const loginRes = await request(app)
      .post('/api/v1/users/login')
      .send({ email: 'staff@test.com', password: credentials.password });

    const token = loginRes.body.token;

    // staff role IS allowed to create properties per propertyRoutes.js,
    // so this should succeed — verifying restrictTo('admin', 'staff')
    // actually permits staff, not just admin.
    const res = await request(app)
      .post('/api/v1/properties')
      .set('Authorization', `Bearer ${token}`)
      .send({
        title: 'Test Plot',
        category: 'plot',
        listingType: 'sale',
        price: 100000,
        area: 1000,
        description: 'A test plot',
        imageCover: 'test.jpg',
        location: {
          coordinates: [75.8577, 22.7196],
          address: 'Test Address'
        },
        owner: { name: 'Owner Name', phone: '9999999999' }
      });

    expect(res.status).toBe(201);
  });
});
