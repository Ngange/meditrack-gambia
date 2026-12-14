const express = require('express');
const validate = require('../middleware/validate');
const {
  validateRegister,
  validateLogin,
  validateDeviceRefresh,
  validateChangePassword,
  validateVerify,
  validateResend,
  validateForgot,
  validateReset,
} = require('../validators/authValidator');
const { requireAuth } = require('../middleware/auth');
const rateLimit = require('../middleware/rateLimit');
const env = require('../config/env');
const { validateRegisterProvider } = require('../validators/providerValidator');
const authController = require('../controllers/authController');

const router = express.Router();

// Registration sends an email, so it is limited per IP to stop someone using it to flood an inbox.
const limitRegistration = rateLimit({ windowMs: 60 * 60 * 1000, max: 20 });
const registerLimit = (req, res, next) => (env.emailVerification ? limitRegistration(req, res, next) : next());
router.post('/register', registerLimit, validate(validateRegister), authController.register);
router.post('/register-provider', registerLimit, validate(validateRegisterProvider), authController.registerProvider);
router.post('/verify-email', rateLimit({ windowMs: 15 * 60 * 1000, max: 20, onlyFailures: true }), validate(validateVerify), authController.verifyEmail);
router.post('/resend-code', rateLimit({ windowMs: 15 * 60 * 1000, max: 10 }), validate(validateResend), authController.resendCode);
router.post('/forgot-password', rateLimit({ windowMs: 15 * 60 * 1000, max: 10 }), validate(validateForgot), authController.forgotPassword);
router.post('/reset-password', rateLimit({ windowMs: 15 * 60 * 1000, max: 20, onlyFailures: true }), validate(validateReset), authController.resetPassword);
router.post('/login', validate(validateLogin), authController.login);

router.post(
  '/change-password',
  rateLimit({ windowMs: 15 * 60 * 1000, max: 10, onlyFailures: true }),
  requireAuth,
  validate(validateChangePassword),
  authController.changePassword,
);

// A phone trades its device key for a login token (no password). Wrong keys are counted per IP.
router.post(
  '/device-refresh',
  rateLimit({ windowMs: 15 * 60 * 1000, max: 20, onlyFailures: true }),
  validate(validateDeviceRefresh),
  authController.deviceRefresh,
);

module.exports = router;
