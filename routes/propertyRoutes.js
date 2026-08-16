const express = require('express');
const propertyController = require('../controllers/propertyController');
const authController = require('../controllers/authController');
const enquiryRouter = require('./enquiryRoutes');

const router = express.Router();

// Nested route: POST /api/v1/properties/:propertyId/enquiries
router.use('/:propertyId/enquiries', enquiryRouter);

router
  .route('/within/:distance/center/:latlng/unit/:unit')
  .get(propertyController.getPropertiesWithin);

// Public: anyone can submit a property to sell/rent — no login required.
// Goes live as 'pending', invisible to buyers until admin approves it.
router.post('/submit', propertyController.submitProperty);

// Admin-only: full visibility (all approval statuses) with owner
// contact details revealed. Mounted BEFORE '/:id' so 'manage' isn't
// swallowed by the :id param matcher.
router.get(
  '/manage',
  authController.protect,
  authController.restrictTo('admin', 'staff'),
  propertyController.getAllPropertiesForAdmin
);

router.get(
  '/:id/owner',
  authController.protect,
  authController.restrictTo('admin', 'staff'),
  propertyController.getPropertyWithOwner
);

router.patch(
  '/:id/approve',
  authController.protect,
  authController.restrictTo('admin'),
  propertyController.approveProperty
);

router.patch(
  '/:id/reject',
  authController.protect,
  authController.restrictTo('admin'),
  propertyController.rejectProperty
);

router
  .route('/')
  .get(propertyController.getAllProperties)
  .post(
    authController.protect,
    authController.restrictTo('admin', 'staff'),
    propertyController.uploadPropertyImages,
    propertyController.resizePropertyImages,
    propertyController.createProperty
  );

router
  .route('/:id')
  .get(propertyController.getProperty)
  .patch(
    authController.protect,
    authController.restrictTo('admin', 'staff'),
    propertyController.uploadPropertyImages,
    propertyController.resizePropertyImages,
    propertyController.updateProperty
  )
  .delete(
    authController.protect,
    authController.restrictTo('admin'),
    propertyController.deleteProperty
  );

module.exports = router;
