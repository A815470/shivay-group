const express = require('express');
const enquiryController = require('../controllers/enquiryController');
const authController = require('../controllers/authController');

// mergeParams: true lets this router see :propertyId / :serviceId from
// the parent router when mounted at /properties/:propertyId/enquiries
// or /construction-services/:serviceId/enquiries.
const router = express.Router({ mergeParams: true });

// Public: anyone can submit an enquiry (general contact, property
// interest, or construction quote request) — no login required, since
// requiring an account just to ask a question would lose leads.
router
  .route('/')
  .post(
    enquiryController.setPropertyId,
    enquiryController.setServiceId,
    enquiryController.createEnquiry
  );

// Everything below is admin-only: viewing and managing submitted leads.
router.use(authController.protect, authController.restrictTo('admin', 'staff'));

router.route('/').get(enquiryController.getAllEnquiries);

router
  .route('/:id')
  .get(enquiryController.getEnquiry)
  .patch(enquiryController.updateEnquiry)
  .delete(enquiryController.deleteEnquiry);

module.exports = router;
