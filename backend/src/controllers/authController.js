const asyncHandler = require('../utils/asyncHandler');
const authService = require('../services/authService');

const register = asyncHandler(
  'Registration failed. Please try again.',
  async (req, res) => {
    res.status(201).json(await authService.registerPatient(req.valid));
  },
);

const registerProvider = asyncHandler(
  'Registration failed. Please try again.',
  async (req, res) => {
    res.status(201).json(await authService.registerProvider(req.valid));
  },
);

const login = asyncHandler('Login failed. Please try again.', async (req, res) => {
  res.json(await authService.login(req.valid, { ip: req.ip, userAgent: req.get('user-agent') }));
});

const deviceRefresh = asyncHandler('Could not sync. Please try again.', async (req, res) => {
  res.json(await authService.refreshDevice(req.valid));
});

const changePassword = asyncHandler('Could not change the password.', async (req, res) => {
  res.json(await authService.changePassword(req.user.userId, req.valid));
});

const verifyEmail = asyncHandler('Could not check the code.', async (req, res) => {
  res.json(await require('../services/emailVerificationService').verify(req.valid.email, req.valid.code));
});

const resendCode = asyncHandler('Could not send the code.', async (req, res) => {
  res.json(await require('../services/emailVerificationService').resend(req.valid.email));
});

const forgotPassword = asyncHandler('Could not send the code.', async (req, res) => {
  res.json(await require('../services/passwordResetService').request(req.valid.email));
});

const resetPassword = asyncHandler('Could not reset the password.', async (req, res) => {
  res.json(await require('../services/passwordResetService').reset(req.valid));
});

module.exports = { forgotPassword, resetPassword, verifyEmail, resendCode, changePassword, register, registerProvider, login, deviceRefresh };
