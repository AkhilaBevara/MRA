const express = require('express');
const { body } = require('express-validator');
const {
  register,
  login,
  logout,
  getMe,
  listUsers,
  updateUser,
  deleteUser,
} = require('../controllers/authController');
const { protect } = require('../middleware/auth');
const { requireRole } = require('../middleware/role');
const { validate } = require('../middleware/validate');

const router = express.Router();

router.post(
  '/register',
  [
    body('name').trim().notEmpty().withMessage('Name is required'),
    body('email').isEmail().withMessage('Valid email is required'),
    body('password').isLength({ min: 6 }).withMessage('Password must be at least 6 characters'),
    validate,
  ],
  register
);

router.post(
  '/login',
  [
    body('email').isEmail().withMessage('Valid email is required'),
    body('password').notEmpty().withMessage('Password is required'),
    validate,
  ],
  login
);

router.post('/logout', logout);
router.get('/me', protect, getMe);

// Admin user management
router.get('/users', protect, requireRole('admin'), listUsers);
router.patch('/users/:id', protect, requireRole('admin'), updateUser);
router.delete('/users/:id', protect, requireRole('admin'), deleteUser);

module.exports = router;
