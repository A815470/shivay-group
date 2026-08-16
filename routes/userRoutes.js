const express = require('express');
const authController = require('../controllers/authController');
const User = require('../models/userModel');
const catchAsync = require('../utils/catchAsync');

const router = express.Router();

router.post('/login', authController.login);
router.get('/logout', authController.logout);

router.get(
  '/me',
  authController.protect,
  catchAsync(async (req, res) => {
    res.status(200).json({
      status: 'success',
      data: { user: req.user }
    });
  })
);

// Only an existing admin can create new staff/admin accounts — there is
// intentionally no public signup route for this admin-only backend.
router.post(
  '/',
  authController.protect,
  authController.restrictTo('admin'),
  catchAsync(async (req, res) => {
    const newUser = await User.create(req.body);
    newUser.password = undefined;
    res.status(201).json({
      status: 'success',
      data: { user: newUser }
    });
  })
);

module.exports = router;
