require('./setup');
const request = require('supertest');
const app = require('../app');
const Property = require('../models/propertyModel');
const User = require('../models/userModel');

describe('Properties', () => {
  const sampleProperty = {
    title: 'Sample Farmhouse',
    category: 'farmhouse',
    listingType: 'sale',
    price: 5000000,
    area: 2,
    areaUnit: 'acre',
    description: 'A lovely test farmhouse',
    imageCover: 'sample.jpg',
    location: {
      coordinates: [75.8577, 22.7196],
      address: 'Test Farm Road',
      city: 'Indore'
    },
    owner: {
      name: 'Test Owner',
      phone: '9999999999',
      email: 'owner@test.com'
    },
    approvalStatus: 'approved'
  };

  const createAdmin = async (email = 'admin2@test.com') => {
    await User.create({
      name: 'Admin',
      email,
      password: 'password123',
      passwordConfirm: 'password123',
      role: 'admin'
    });
    const loginRes = await request(app)
      .post('/api/v1/users/login')
      .send({ email, password: 'password123' });
    return loginRes.body.token;
  };

  afterEach(async () => {
    await Property.deleteMany({});
    await User.deleteMany({});
  });

  it('allows public read access with no auth (GET all)', async () => {
    await Property.create(sampleProperty);
    const res = await request(app).get('/api/v1/properties');

    expect(res.status).toBe(200);
    expect(res.body.results).toBe(1);
  });

  it('never returns owner details on the public listing endpoint', async () => {
    await Property.create(sampleProperty);
    const res = await request(app).get('/api/v1/properties');

    expect(res.status).toBe(200);
    expect(res.body.data.data[0].owner).toBeUndefined();
  });

  it('never returns owner details on the public single-property endpoint', async () => {
    const property = await Property.create(sampleProperty);
    const res = await request(app).get(`/api/v1/properties/${property._id}`);

    expect(res.status).toBe(200);
    expect(res.body.data.data.owner).toBeUndefined();
  });

  it('does not show pending properties on the public listing', async () => {
    await Property.create({ ...sampleProperty, approvalStatus: 'pending' });
    const res = await request(app).get('/api/v1/properties');

    expect(res.status).toBe(200);
    expect(res.body.results).toBe(0);
  });

  it('blocks property creation with no auth token', async () => {
    const res = await request(app)
      .post('/api/v1/properties')
      .send(sampleProperty);

    expect(res.status).toBe(401);
  });

  it('allows an admin to create a property, auto-approved', async () => {
    const token = await createAdmin();

    const res = await request(app)
      .post('/api/v1/properties')
      .set('Authorization', `Bearer ${token}`)
      .send({ ...sampleProperty, approvalStatus: undefined });

    expect(res.status).toBe(201);
    expect(res.body.data.data.title).toBe(sampleProperty.title);
    expect(res.body.data.data.slug).toBe('sample-farmhouse');
    expect(res.body.data.data.approvalStatus).toBe('approved');
  });

  it('filters properties by category', async () => {
    await Property.create(sampleProperty);
    await Property.create({
      ...sampleProperty,
      title: 'Sample Plot',
      category: 'plot'
    });

    const res = await request(app).get('/api/v1/properties?category=plot');

    expect(res.status).toBe(200);
    expect(res.body.results).toBe(1);
    expect(res.body.data.data[0].category).toBe('plot');
  });

  it('rejects an invalid category at the model level', async () => {
    await expect(
      Property.create({ ...sampleProperty, category: 'castle' })
    ).rejects.toThrow();
  });

  describe('Seller submission flow', () => {
    const submission = {
      title: 'Seller Submitted Plot',
      category: 'plot',
      listingType: 'sale',
      price: 1200000,
      area: 1500,
      description: 'A plot submitted by a seller',
      imageCover: 'submitted.jpg',
      location: { coordinates: [75.8, 22.7], address: 'Some Road' },
      ownerName: 'Seller Name',
      ownerPhone: '9888888888',
      ownerEmail: 'seller@test.com'
    };

    it('lets anyone submit a property with no auth', async () => {
      const res = await request(app)
        .post('/api/v1/properties/submit')
        .send(submission);

      expect(res.status).toBe(201);
      expect(res.body.data.data.approvalStatus).toBe('pending');
    });

    it('rejects a submission with no owner phone', async () => {
      const { ownerPhone, ...rest } = submission;
      const res = await request(app)
        .post('/api/v1/properties/submit')
        .send(rest);

      expect(res.status).toBe(400);
    });

    it('keeps a submitted property invisible to the public until approved', async () => {
      await request(app).post('/api/v1/properties/submit').send(submission);

      const publicRes = await request(app).get('/api/v1/properties');
      expect(publicRes.body.results).toBe(0);
    });

    it('lets admin see pending submissions WITH owner details via /manage', async () => {
      await request(app).post('/api/v1/properties/submit').send(submission);
      const token = await createAdmin('admin3@test.com');

      const res = await request(app)
        .get('/api/v1/properties/manage?approvalStatus=pending')
        .set('Authorization', `Bearer ${token}`);

      expect(res.status).toBe(200);
      expect(res.body.results).toBe(1);
      expect(res.body.data.data[0].owner.name).toBe('Seller Name');
      expect(res.body.data.data[0].owner.phone).toBe('9888888888');
    });

    it('blocks a non-admin from accessing /manage', async () => {
      const res = await request(app).get('/api/v1/properties/manage');
      expect(res.status).toBe(401);
    });

    it('makes a property publicly visible once admin approves it', async () => {
      const submitRes = await request(app)
        .post('/api/v1/properties/submit')
        .send(submission);
      const propertyId = submitRes.body.data.data.id;
      const token = await createAdmin('admin4@test.com');

      await request(app)
        .patch(`/api/v1/properties/${propertyId}/approve`)
        .set('Authorization', `Bearer ${token}`);

      const publicRes = await request(app).get('/api/v1/properties');
      expect(publicRes.body.results).toBe(1);
    });
  });
});
