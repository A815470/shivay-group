const express = require('express');
const constructionController = require('../controllers/constructionController');
const authController = require('../controllers/authController');
const enquiryRouter = require('./enquiryRoutes');

const router = express.Router();

// Nested route: POST /api/v1/construction-services/:serviceId/enquiries
router.use('/:serviceId/enquiries', enquiryRouter);

router
  .route('/')
  .get(constructionController.getAllServices)
  .post(
    authController.protect,
    authController.restrictTo('admin', 'staff'),
    constructionController.createService
  );

router
  .route('/:id')
  .get(constructionController.getService)
  .patch(
    authController.protect,
    authController.restrictTo('admin', 'staff'),
    constructionController.updateService
  )
  .delete(
    authController.protect,
    authController.restrictTo('admin'),
    constructionController.deleteService
  );

module.exports = router;
