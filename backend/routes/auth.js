import express from 'express';
const router = express.Router();
import { 
  registerPatient, 
  registerDoctor, 
  login, 
  getMe,
  registerPatientOtp,
  verifyPatientOtp,
  resendPatientOtp,
  loginRequestOtp,
  loginVerifyOtp,
  forgotPasswordRequestOtp,
  forgotPasswordResendOtp,
  forgotPasswordVerifyAndReset,
  updateSecuritySettings,
  googleLogin,
  changePassword,
  validateInstitution,
  getActiveSessions,
  revokeSession,
  revokeAllOtherSessions,
  logoutUser,
  requestSessionTransfer,
  verifySessionTransferToken,
  resendSessionTransferOtp,
  confirmSessionTransfer
} from '../controllers/authController.js';
import { protect } from '../middleware/auth.js';
import upload from '../middleware/upload.js';
import { authLimiter } from '../middleware/rateLimit.js';

const optionalProtect = async (req, res, next) => {
  if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
    return protect(req, res, next);
  }
  return next();
};

router.post('/validate-institution', validateInstitution);
router.post('/register/patient', authLimiter, registerPatient);
router.post('/register/patient-otp', authLimiter, registerPatientOtp);
router.post('/register/verify-patient', authLimiter, verifyPatientOtp);
router.post('/register/resend-otp', authLimiter, resendPatientOtp);
router.post('/register/doctor', authLimiter, upload.array('documents', 10), registerDoctor);
router.post('/login', authLimiter, login);
router.post('/google', authLimiter, googleLogin);
router.post('/logout', optionalProtect, logoutUser);
router.post('/login/request-otp', authLimiter, loginRequestOtp);
router.post('/login/verify-otp', authLimiter, loginVerifyOtp);
router.post('/forgot-password/request-otp', authLimiter, forgotPasswordRequestOtp);
router.post('/forgot-password/resend-otp', authLimiter, forgotPasswordResendOtp);
router.post('/forgot-password/reset', authLimiter, forgotPasswordVerifyAndReset);
router.get('/me', protect, getMe);
router.get('/profile', protect, getMe);
router.put('/security-settings', protect, updateSecuritySettings);
router.put('/change-password', protect, changePassword);

// Device Sessions Management
router.get('/sessions', protect, getActiveSessions);
router.delete('/sessions/:sessionId', protect, revokeSession);
router.delete('/sessions', protect, revokeAllOtherSessions);

// Single Active Session Transfer & Remote Logout
router.post('/session-transfer/request', authLimiter, requestSessionTransfer);
router.get('/session-transfer/verify-token', verifySessionTransferToken);
router.post('/session-transfer/resend-otp', authLimiter, resendSessionTransferOtp);
router.post('/session-transfer/confirm', authLimiter, confirmSessionTransfer);

export default router;
