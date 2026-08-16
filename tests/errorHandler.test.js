const AppError = require('../utils/appError');
const globalErrorHandler = require('../controllers/errorController');

describe('globalErrorHandler', () => {
  const makeRes = () => {
    const res = {};
    res.status = jest.fn().mockReturnValue(res);
    res.json = jest.fn().mockReturnValue(res);
    return res;
  };

  const originalEnv = process.env.NODE_ENV;
  afterEach(() => {
    process.env.NODE_ENV = originalEnv;
  });

  it('sends a response when NODE_ENV is "test" (the Jest default)', () => {
    process.env.NODE_ENV = 'test';
    const err = new AppError('Something failed', 400);
    const req = { originalUrl: '/api/v1/properties' };
    const res = makeRes();

    globalErrorHandler(err, req, res, () => {});

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalled();
  });

  it('correctly maps a Mongoose ValidationError to a 400, not a 500', () => {
    process.env.NODE_ENV = 'test';
    // Simulate a real Mongoose ValidationError shape: name is on the
    // prototype, which is exactly what object-spread drops if not
    // explicitly restored.
    const err = new Error('User validation failed');
    err.name = 'ValidationError';
    err.errors = { email: { message: 'Invalid email' } };
    const req = { originalUrl: '/api/v1/enquiries' };
    const res = makeRes();

    globalErrorHandler(err, req, res, () => {});

    expect(res.status).toHaveBeenCalledWith(400);
  });
});
