const express = require('express');
const viewsController = require('../controllers/viewsController');
const authController = require('../controllers/authController');

const router = express.Router();

router.use(authController.isLoggedIn);

router.get('/', viewsController.getHome);
router.get('/properties', viewsController.getProperties);
router.get('/properties/:slug', viewsController.getPropertyDetail);
router.get('/construction', viewsController.getConstruction);
router.get('/about', viewsController.getAbout);
router.get('/contact', viewsController.getContact);
router.get('/sell-property', viewsController.getSellProperty);
router.get('/payment-success', viewsController.getPaymentSuccess);
router.get('/payment-cancel', viewsController.getPaymentCancel);
router.get('/admin/login', viewsController.getLoginForm);

module.exports = router;
