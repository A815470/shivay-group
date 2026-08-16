require('./setup');
const request = require('supertest');
const app = require('../app');
const Property = require('../models/propertyModel');
const Enquiry = require('../models/enquiryModel');
const User = require('../models/userModel');

describe('Enquiries', () => {
  afterEach(async () => {
    await Property.deleteMany({});
    await Enquiry.deleteMany({});
    await User.deleteMany({});
  });

  it('allows a public general enquiry with no auth', async () => {
    const res = await request(app)
      .post('/api/v1/enquiries')
      .send({
        type: 'general',
        name: 'John Doe',
        email: 'john@test.com',
        phone: '9999999999',
        message: 'Interested in your services'
      });

    expect(res.status).toBe(201);
    expect(res.body.data.data.type).toBe('general');
  });

  it('creates a property-linked enquiry via the nested route', async () => {
    const property = await Property.create({
      title: 'Test House',
      category: 'house',
      listingType: 'rent',
      price: 15000,
      area: 1000,
      description: 'A test house',
      imageCover: 'test.jpg',
      location: { coordinates: [75.8, 22.7], address: 'Test Rd' },
      owner: { name: 'Test Owner', phone: '9999999999' }
    });

    const res = await request(app)
      .post(`/api/v1/properties/${property._id}/enquiries`)
      .send({
        name: 'Jane Doe',
        email: 'jane@test.com',
        phone: '8888888888',
        message: 'Is this still available?'
      });

    expect(res.status).toBe(201);
    expect(res.body.data.data.type).toBe('property');
  });

  it('blocks listing all enquiries without admin auth', async () => {
    const res = await request(app).get('/api/v1/enquiries');
    expect(res.status).toBe(401);
  });

  it('rejects an enquiry with an invalid email', async () => {
    const res = await request(app)
      .post('/api/v1/enquiries')
      .send({
        type: 'general',
        name: 'Bad Email',
        email: 'not-an-email',
        phone: '9999999999',
        message: 'test'
      });

    expect(res.status).toBe(400);
  });
});
