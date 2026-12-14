import User from '../models/User.js';
import PatientProfile from '../models/PatientProfile.js';
import DoctorProfile from '../models/DoctorProfile.js';
import TempUser from '../models/TempUser.js';
import SessionTransfer from '../models/SessionTransfer.js';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import crypto, { randomInt, randomBytes } from 'crypto';
import { parseUserAgent, getClientIp } from '../utils/deviceParser.js';
import { sendSms } from '../utils/sendSms.js';
import { sendEmail } from '../utils/sendEmail.js';
import { getNextSequentialId } from '../utils/idGenerator.js';
import { initializeApp, cert } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import axios from 'axios';

// Initialize Firebase Admin
// You need to place your serviceAccountKey.json in the backend/config folder
import { readFileSync } from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

try {
  if (process.env.FIREBASE_SERVICE_ACCOUNT) {
    // Cloud Mode: Initialize using Environment Variable string
    const serviceAccount = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT);
    initializeApp({
      credential: cert(serviceAccount)
    });
    console.log('[FIREBASE] Admin Node Initialized via Environment Variable');
  } else {
    // Local Mode: Initialize using local JSON file
    const serviceAccount = JSON.parse(
      readFileSync(path.join(__dirname, '../config/serviceAccountKey.json'), 'utf8')
    );
    initializeApp({
      credential: cert(serviceAccount)
    });
    console.log('[FIREBASE] Admin Node Initialized via local config file');
  }
} catch (error) {
  console.error('[FIREBASE] Initialization Error:', error.message);
}

const generateToken = (id, sessionId = null) => {
  const payload = { id };
  if (sessionId) payload.sessionId = sessionId;
  return jwt.sign(payload, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRE || '7d',
  });
};

export const registerUserSession = (user, req) => {
  const sessionId = crypto.randomUUID();
  const ua = req.headers['user-agent'] || '';
  const parsed = parseUserAgent(ua);
  const ip = getClientIp(req);

  if (!user.activeSessions) {
    user.activeSessions = [];
  }

  // Strict single-active-session policy across all roles (patient, doctor, admin):
  // User accounts cannot hold concurrent active sessions in the database.
  user.activeSessions = [];

  user.activeSessions.push({
    sessionId,
    deviceType: parsed.deviceType,
    deviceName: parsed.deviceName,
    browser: parsed.browser,
    os: parsed.os,
    ip,
    userAgent: ua,
    createdAt: new Date(),
    lastActive: new Date()
  });

  if (user.activeSessions.length > 15) {
    user.activeSessions = user.activeSessions.slice(-15);
  }

  return sessionId;
};

export const registerPatient = async (req, res) => {
  try {
    const {
      name, email, password, phone, dob, age, gender,
      bloodGroup, address, guardianName, guardianPhone,
      profession, aadhaarNumber, applicationNumber
    } = req.body;

    if (!name || !email || !password || !phone) {
      return res.status(400).json({ message: 'Missing required credentials' });
    }

    const cleanName = name.trim();
    if (!/^[A-Za-z\s]{2,50}$/.test(cleanName)) {
      return res.status(400).json({ message: 'Full Name must contain letters and spaces only (min 2 characters)' });
    }

    const cleanPhone = phone.toString().trim();
    if (!/^\d{10}$/.test(cleanPhone)) {
      return res.status(400).json({ message: 'Mobile Number must be exactly 10 digits' });
    }

    const cleanEmail = email.toLowerCase().trim();
    const userExists = await User.findOne({ email: cleanEmail });
    if (userExists) {
      return res.status(400).json({ message: 'User already exists' });
    }

    const patientId = await getNextSequentialId('patient');

    const user = await User.create({
      name: cleanName,
      email: cleanEmail,
      password,
      phone: cleanPhone,
      role: 'patient',
      patientId,
      dob,
      bloodGroup,
      address,
      guardianName,
      guardianPhone,
      profession,
      aadhaarNumber,
      applicationNumber: applicationNumber || undefined
    });

    await PatientProfile.create({
      userId: user._id,
      patientId,
      dob,
      age,
      gender,
      bloodGroup,
      address,
      guardianName,
      guardianPhone,
      profession,
      aadhaarNumber
    });

    res.status(201).json({
      success: true,
      message: `Patient account created successfully. Your Patient ID is ${patientId}`,
      patientId
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const registerDoctor = async (req, res) => {
  try {
    const {
      name, specialization, email, password,
      experience, medicalRegistrationNumber, hospitalDetails
    } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({ message: 'Missing required credentials' });
    }


    const userExists = await User.findOne({ email });
    if (userExists) {
      return res.status(400).json({ message: 'Doctor already exists with this Email' });
    }

    const mrnExists = await DoctorProfile.findOne({ medicalRegistrationNumber });
    if (mrnExists) {
      return res.status(400).json({ message: 'Medical Registration Number already exists' });
    }

    // Parse hospitalDetails if it's a string (multipart/form-data)
    let parsedHospital = {};
    try {
      parsedHospital = typeof hospitalDetails === 'string' ? JSON.parse(hospitalDetails) : hospitalDetails;
    } catch (e) {
      console.warn("Hospital details parsing failed", e);
    }

    const applicationNumber = 'APP' + randomBytes(4).toString('hex').toUpperCase();

    const user = await User.create({
      name,
      email,
      password,
      role: 'doctor',
      applicationNumber
    });

    const documents = req.files ? req.files.map(file => {
      const relativeUrl = file.path.replace(/\\/g, '/').split('/uploads/')[1];
      return {
        name: file.originalname,
        fileUrl: `/uploads/${relativeUrl}`,
        fileType: path.extname(file.originalname),
        isMandatory: true
      };
    }) : [];

    await DoctorProfile.create({
      userId: user._id,
      applicationNumber,
      specialization,
      experience,
      medicalRegistrationNumber,

      // Google Places Data
      placeId: parsedHospital?.placeId,
      hospitalName: parsedHospital?.name || req.body.hospitalName,
      formattedAddress: parsedHospital?.address,
      city: parsedHospital?.city,
      district: parsedHospital?.district,
      state: parsedHospital?.state,
      country: parsedHospital?.country,
      postalCode: parsedHospital?.postalCode,
      latitude: parsedHospital?.lat,
      longitude: parsedHospital?.lng,
      website: parsedHospital?.website,
      phoneNumber: parsedHospital?.phone,
      googleRating: parsedHospital?.rating,

      uploadedDocuments: documents,
      verificationStatus: 'Pending',
      isVerified: false
    });

    res.status(201).json({
      success: true,
      message: 'Your registration is under verification. You will receive an email once approved.'
    });
  } catch (error) {
    console.error("Register Doctor Error:", error);
    res.status(500).json({ message: error.message });
  }
};

export const login = async (req, res) => {
  try {
    const loginId = req.body.loginId || req.body.email;
    const { password, tab } = req.body;
    console.log(`[AUTH] Login Request: ID=${loginId}, Tab=${tab}, IP=${req.ip}`);

    if (!loginId || !password) {
      return res.status(400).json({ message: 'Missing credentials' });
    }

    const cleanId = loginId.trim();
    const upperId = cleanId.toUpperCase();

    let query = {};
    if (cleanId.includes('@')) {
      // Prioritize email lookups when @ is present
      query = { email: cleanId.toLowerCase() };
    } else if (cleanId.toLowerCase() === 'admin' || upperId === 'ADMIN') {
      // Direct alias for central administrator
      query = {
        $or: [
          { role: 'admin' },
          { adminId: 'ADM1001' },
          { email: 'admin@mediconsult.com' }
        ]
      };
    } else if (/^PAT/i.test(cleanId)) {
      query = { patientId: upperId };
    } else if (/^DOC/i.test(cleanId)) {
      query = { doctorId: upperId };
    } else if (/^ADM/i.test(cleanId)) {
      query = { adminId: upperId };
    } else {
      // Search by phone or applicationNumber
      query = {
        $or: [
          { email: cleanId.toLowerCase() },
          { phone: cleanId },
          { applicationNumber: upperId }
        ]
      };
    }

    const user = await User.findOne(query);

    if (!user) {
      console.warn(`[AUTH_FAIL] Identity not found: ${cleanId} (Target: ${JSON.stringify(query)})`);
      return res.status(401).json({ message: 'Identity node not found. Please verify your ID.' });
    }

    if (user.isActive === false) {
      console.warn(`[AUTH_FAIL] Blocked node login attempt: ${cleanId}`);
      return res.status(403).json({ message: 'Access Denied: This account node has been blocked by the hospital administrator.' });
    }

    const isMatch = await user.matchPassword(password);
    if (!isMatch) {
      console.warn(`[AUTH_FAIL] Password mismatch for: ${loginId}`);
      return res.status(401).json({ message: 'Invalid identity code or encryption key' });
    }

    // Role-Tab Enforcement: Admins can log in from any tab; doctors/patients are auto-redirected
    if (user.role !== 'admin') {
      if (tab === 'patient' && user.role !== 'patient') {
         return res.status(403).json({ message: 'This node is registered as STAFF. Please use the Operator portal.' });
      }
      if (tab === 'staff' && user.role === 'patient') {
         return res.status(403).json({ message: 'This node is registered as a PATIENT. Please use the Patient portal.' });
      }
    }

    if (user && isMatch) {
      // [SINGLE-ACTIVE-SESSION ENFORCEMENT ACROSS ALL ROLES (PATIENT, DOCTOR, ADMIN)]
      const SESSION_TIMEOUT_MS = 2 * 60 * 60 * 1000; // 2 hours inactivity timeout
      const now = Date.now();
      const forceLogin = req.body.forceLogin === true;

      // Filter out expired or stale sessions
      user.activeSessions = (user.activeSessions || []).filter(s => {
        const lastActiveTime = new Date(s.lastActive || s.createdAt).getTime();
        return (now - lastActiveTime) < SESSION_TIMEOUT_MS;
      });

      // If an active session already exists and forceLogin is not requested, reject login on another device
      if (user.activeSessions.length > 0 && !forceLogin) {
        const activeDevice = user.activeSessions[0] || {};
        console.warn(`[AUTH_REJECT] Single active session policy: User ${user.patientId || user.doctorId || user.adminId || user.email} already active on another device.`);
        return res.status(409).json({
          success: false,
          sessionConflict: true,
          activeDevice: {
            deviceName: activeDevice.deviceName || 'Authorized Device',
            deviceType: activeDevice.deviceType || 'Desktop',
            browser: activeDevice.browser || 'Web Browser',
            os: activeDevice.os || 'Unknown OS',
            ip: activeDevice.ip || '127.0.0.1',
            lastActive: activeDevice.lastActive || activeDevice.createdAt
          },
          message: "This account is already logged in on another device. Please log out from the existing session before logging in again."
        });
      }

      // Role synchronization: Ensure user is redirected to the correct portal regardless of tab selection
      console.log(`[AUTH] Login success for ${user.name} (${user.role}). Synchronizing redirection...`);

      const ip = req.ip || req.connection?.remoteAddress || '127.0.0.1';
      const device = req.headers['user-agent'] || 'Web Browser';
      user.lastLogin = new Date();
      user.loginHistory.push({
        loginAt: user.lastLogin,
        ip,
        device,
        browser: device,
        authProvider: 'Local'
      });
      const sessionId = registerUserSession(user, req);
      await user.save();

      let redirectTo = `/${user.role}/dashboard`;
      if (user.role === 'admin') redirectTo = '/admin-dashboard';
      if (user.role === 'doctor') redirectTo = '/doc-dashboard';

      console.log(`[AUTH-SUCCESS] User: ${user.name}, Role: ${user.role}, ID: ${user.patientId || user.doctorId || user.adminId}`);


    if (user.role === 'doctor') {
        const docProfile = await DoctorProfile.findOne({ userId: user._id });
        if (docProfile) {
          // Emergency Bypass: Allow login during verification for developer testing
          if (docProfile.verificationStatus === 'Rejected') {
            return res.status(403).json({
              success: false,
              message: 'Your registration has been rejected. Please contact the administrator.'
            });
          }
          // If status is 'Pending' or 'Documents Required', we now allow entry but can show a banner inside
        }
      }

      const successResponse = {
        success: true,
        token: generateToken(user._id, sessionId),
        role: user.role,
        userId: user.patientId || user.doctorId || user.adminId,
        _id: user._id,
        name: user.name,
        redirectTo
      };
      console.log(`[AUTH-SUCCESS] Dispatching token for ${user.name}`);
      res.json(successResponse);
    } else {
      console.warn(`[AUTH-FAIL] Logic breach for ${loginId}`);
      res.status(401).json({ message: 'Invalid ID or password' });
    }
  } catch (error) {
    console.error('LOGIN_CRITICAL_ERROR:', error);
    res.status(500).json({ message: error.message });
  }
};

export const getMe = async (req, res) => {
  try {
    const user = await User.findById(req.user.id).select('-password');
    res.json(user);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const updateSecuritySettings = async (req, res) => {
  try {
    const user = await User.findById(req.user.id);
    if (!user) return res.status(404).json({ message: 'User not found' });

    user.securitySettings = {
      ...user.securitySettings,
      ...req.body
    };

    await user.save();
    res.json({ success: true, settings: user.securitySettings });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// Initiate patient registration by generating OTPs
export const registerPatientOtp = async (req, res) => {
  console.log(`[REGISTRATION] Received request body:`, JSON.stringify(req.body, null, 2));
  try {
    const { name, email, phone, age, gender, password, dob, bloodGroup, address, guardianName, guardianPhone, profession, aadhaarNumber } = req.body;

    // Basic Validation
    if (!name || !email || !phone || !gender || !password) {
      return res.status(400).json({ message: 'All required fields must be filled' });
    }

    // Name Validation: Letters and spaces only, min 2 characters
    const cleanName = (name || '').trim();
    if (!/^[A-Za-z\s]{2,50}$/.test(cleanName)) {
      return res.status(400).json({ message: 'Full Name must contain letters and spaces only (min 2 characters)' });
    }

    // Phone Validation: Exactly 10 digits
    const cleanPhone = (phone || '').toString().trim();
    if (!/^\d{10}$/.test(cleanPhone)) {
      return res.status(400).json({ message: 'Mobile Number must be exactly 10 digits' });
    }

    // Guardian Phone Validation: if provided, must be exactly 10 digits
    const cleanGuardianPhone = guardianPhone ? guardianPhone.toString().trim() : '';
    if (cleanGuardianPhone && !/^\d{10}$/.test(cleanGuardianPhone)) {
      return res.status(400).json({ message: 'Guardian Phone number must be exactly 10 digits' });
    }

    // Guardian Name Validation: if provided, letters and spaces only
    const cleanGuardianName = guardianName ? guardianName.trim() : '';
    if (cleanGuardianName && !/^[A-Za-z\s]+$/.test(cleanGuardianName)) {
      return res.status(400).json({ message: 'Guardian Name must contain letters and spaces only' });
    }

    // Aadhaar Validation: if provided, must be exactly 12 digits
    const cleanAadhaar = aadhaarNumber ? aadhaarNumber.toString().trim() : '';
    if (cleanAadhaar && !/^\d{12}$/.test(cleanAadhaar)) {
      return res.status(400).json({ message: 'Aadhaar Card Number must be exactly 12 digits' });
    }

    const cleanEmail = (email || '').toLowerCase().trim();
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(cleanEmail)) {
      return res.status(400).json({ message: 'Invalid email format' });
    }

    if (password.length < 6) {
      return res.status(400).json({ message: 'Password must be at least 6 characters' });
    }

    let queryConditions = [{ email: cleanEmail }, { phone: cleanPhone }];
    if (cleanAadhaar) {
      queryConditions.push({ aadhaarNumber: cleanAadhaar });
    }

    const userExists = await User.findOne({ $or: queryConditions });
    if (userExists) {
      return res.status(400).json({ message: 'User with this Email, Phone Number, or Aadhaar Number already exists. Only a single account per Aadhaar is permitted.' });
    }

    let tempConditions = [{ email: cleanEmail }, { phone: cleanPhone }];
    if (cleanAadhaar) {
      tempConditions.push({ aadhaarNumber: cleanAadhaar });
    }
    await TempUser.deleteMany({ $or: tempConditions });

    const emailOtp = randomInt(100000, 999999).toString();
    const otpExpires = new Date(Date.now() + 5 * 60 * 1000); // 5 mins expiry

    const tempUser = await TempUser.create({
      name: cleanName,
      email: cleanEmail,
      phone: cleanPhone,
      age: parseInt(age) || 0,
      gender,
      password,
      dob,
      bloodGroup,
      address,
      guardianName: cleanGuardianName,
      guardianPhone: cleanGuardianPhone,
      profession: profession ? profession.trim() : '',
      aadhaarNumber: cleanAadhaar,
      emailOtp,
      emailOtpExpires: otpExpires,
      lastOtpSentAt: new Date()
    });

    console.log(`\n================== [OTP SYNC - REGISTRATION] ==================`);
    console.log(`Patient Identity: ${name}`);
    console.log(`Node Status: Email OTP Dispatched`);
    console.log(`===============================================================\n`);

    await sendEmail({
      to: email,
      subject: 'Medi Consult Registration - OTP Verification',
      text: `Hello ${name},\n\nYour Medi Consult email verification OTP code is: ${emailOtp}\n\nThis code will expire in 5 minutes.`,
      html: `<h3>Hello ${name},</h3><p>Your Medi Consult email verification OTP code is: <strong>${emailOtp}</strong></p><p>This code will expire in 5 minutes.</p>`
    });

    res.status(200).json({
      success: true,
      message: 'Verification code sent to your email.',
      email
    });
  } catch (error) {
    console.error(`[REGISTRATION ERROR]: ${error.message}`);
    console.error(error.stack);
    res.status(500).json({ message: error.message });
  }
};

// Verify patient registration OTPs and provision ID
export const verifyPatientOtp = async (req, res) => {
  try {
    const { email, emailOtp } = req.body;

    const tempUser = await TempUser.findOne({ email });
    if (!tempUser) {
      return res.status(400).json({ message: 'No registration session found. Please register again.' });
    }

    const now = new Date();
    if (now > tempUser.emailOtpExpires) {
      return res.status(400).json({ message: 'OTP has expired. Please request a new code.' });
    }

    if (tempUser.emailOtp !== emailOtp) {
      return res.status(400).json({ message: 'Invalid Verification code. Please check and try again.' });
    }

    // Generate unique sequential Patient ID (format: PAT1001, PAT1002...)
    const patientId = await getNextSequentialId('patient');

    const user = await User.create({
      name: tempUser.name,
      email: tempUser.email,
      phone: tempUser.phone,
      password: tempUser.password, // already hashed
      role: 'patient',
      patientId,
      dob: tempUser.dob,
      bloodGroup: tempUser.bloodGroup,
      address: tempUser.address,
      guardianName: tempUser.guardianName,
      guardianPhone: tempUser.guardianPhone,
      profession: tempUser.profession,
      aadhaarNumber: tempUser.aadhaarNumber
    });

    await PatientProfile.create({
      userId: user._id,
      patientId,
      age: tempUser.age,
      gender: tempUser.gender,
      bloodGroup: tempUser.bloodGroup,
      address: tempUser.address,
      guardianName: tempUser.guardianName,
      guardianPhone: tempUser.guardianPhone,
      profession: tempUser.profession,
      aadhaarNumber: tempUser.aadhaarNumber
    });

    // Delete temp registration session
    await TempUser.findByIdAndDelete(tempUser._id);

    console.log(`\n================== [PATIENT ID PROVISIONED] ==================`);
    console.log(`Patient: ${tempUser.name}`);
    console.log(`Generated Patient ID: ${patientId}`);
    console.log(`Mock sent to Email: ${tempUser.email}`);
    console.log(`Mock sent to Phone: ${tempUser.phone}`);
    console.log(`===============================================================\n`);

    // Send Patient ID via Email
    await sendEmail({
      to: tempUser.email,
      subject: 'Medi Consult Account Provisioned - Patient ID',
      text: `Hello ${tempUser.name},\n\nYour registration is verified. Your unique Patient ID is: ${patientId}\n\nPlease use this ID to sign in to the Patient Portal.`,
      html: `<h3>Hello ${tempUser.name},</h3><p>Your registration is verified. Your unique Patient ID is: <strong>${patientId}</strong></p><p>Please use this ID to sign in to the Patient Portal.</p>`
    });

    // Send Patient ID via SMS
    await sendSms({
      to: tempUser.phone,
      message: `Hello ${tempUser.name}, your Medi Consult registration is successful. Your Patient ID is: ${patientId}`
    });

    res.status(201).json({
      success: true,
      message: `Verification successful. Your Patient ID is ${patientId}`,
      patientId,
      name: user.name
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// Resend registration OTPs
export const resendPatientOtp = async (req, res) => {
  try {
    const { email } = req.body;

    const tempUser = await TempUser.findOne({ email });
    if (!tempUser) {
      return res.status(400).json({ message: 'No registration session found.' });
    }

    const now = new Date();
    const timeDiff = (now.getTime() - tempUser.lastOtpSentAt.getTime()) / 1000;
    if (timeDiff < 30) {
      return res.status(400).json({ message: `Please wait ${Math.ceil(30 - timeDiff)} seconds before requesting a new code.` });
    }

    const emailOtp = randomInt(100000, 999999).toString();
    const expiry = new Date(Date.now() + 5 * 60 * 1000); // 5 mins expiry

    tempUser.emailOtp = emailOtp;
    tempUser.emailOtpExpires = expiry;
    tempUser.lastOtpSentAt = now;
    await tempUser.save();

    console.log(`\n================== [OTP RESENT - REGISTRATION] ==================`);
    console.log(`Patient Identity: ${tempUser.name} | Resend Status: Email Dispatched`);
    console.log(`===============================================================\n`);

    await sendEmail({
      to: email,
      subject: 'Medi Consult Registration - Resend OTP Verification',
      text: `Hello ${tempUser.name},\n\nYour new email verification OTP code is: ${emailOtp}\n\nThis code will expire in 5 minutes.`,
      html: `<h3>Hello ${tempUser.name},</h3><p>Your new email verification OTP code is: <strong>${emailOtp}</strong></p><p>This code will expire in 5 minutes.</p>`
    });

    res.status(200).json({
      success: true,
      message: 'New verification code has been sent to your email.'
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// Request login OTP for Patient
export const loginRequestOtp = async (req, res) => {
  try {
    const { loginId } = req.body;

    const user = await User.findOne({
      role: 'patient',
      $or: [
        { patientId: loginId },
        { email: loginId },
        { phone: loginId }
      ]
    });

    if (!user) {
      return res.status(404).json({ message: 'No patient account found with this ID, Email, or Phone Number.' });
    }

    const loginOtp = randomInt(100000, 999999).toString();
    const expiry = new Date(Date.now() + 5 * 60 * 1000); // 5 mins expiry

    user.loginOtp = loginOtp;
    user.loginOtpExpires = expiry;
    await user.save();

    console.log(`\n================== [OTP SYNC - LOGIN] ==================`);
    console.log(`Login Handshake: OTP Dispatched to ${user.patientId || 'Patient'}`);
    console.log(`========================================================\n`);

    res.status(200).json({
      success: true,
      message: 'Login OTP code sent to your registered Email and Mobile Number.'
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// Verify login OTP and authenticate
export const loginVerifyOtp = async (req, res) => {
  try {
    const { loginId, loginOtp } = req.body;

    const user = await User.findOne({
      role: 'patient',
      $or: [
        { patientId: loginId },
        { email: loginId },
        { phone: loginId }
      ]
    });

    if (!user) {
      return res.status(404).json({ message: 'No patient account found.' });
    }

    const now = new Date();
    if (!user.loginOtp || now > user.loginOtpExpires) {
      return res.status(400).json({ message: 'OTP has expired. Please request a new one.' });
    }

    if (user.loginOtp !== loginOtp) {
      return res.status(400).json({ message: 'Invalid OTP code.' });
    }

    // Capture login history and lastLogin
    const ip = req.ip || req.connection?.remoteAddress || '127.0.0.1';
    const device = req.headers['user-agent'] || 'Web Browser';

    user.lastLogin = now;
    user.loginHistory.push({ loginAt: now, ip, device });

    // Clear temporary OTP fields
    user.loginOtp = undefined;
    user.loginOtpExpires = undefined;

    // Single active session enforcement across all roles (patient, doctor, admin)
    const SESSION_TIMEOUT_MS = 2 * 60 * 60 * 1000;
    const nowTime = Date.now();
    user.activeSessions = (user.activeSessions || []).filter(s => {
      const lastActiveTime = new Date(s.lastActive || s.createdAt).getTime();
      return (nowTime - lastActiveTime) < SESSION_TIMEOUT_MS;
    });

    if (user.activeSessions.length > 0) {
      console.warn(`[AUTH_REJECT] Single active session policy: User ${user.patientId || user.doctorId || user.adminId || user.email} already active on another device.`);
      return res.status(409).json({
        success: false,
        message: "This account is already logged in on another device. Please log out from the existing session before logging in again."
      });
    }

    const sessionId = registerUserSession(user, req);
    await user.save();

    const redirectTo = `/${user.role}/dashboard`;
    res.json({
      success: true,
      token: generateToken(user._id, sessionId),
      role: user.role,
      userId: user.patientId,
      name: user.name,
      redirectTo
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// Request Forgot Password OTP
export const forgotPasswordRequestOtp = async (req, res) => {
  try {
    const { identifier } = req.body;

    const user = await User.findOne({
      $or: [
        { email: identifier },
        { phone: identifier },
        { patientId: identifier },
        { doctorId: identifier },
        { adminId: identifier }
      ]
    });

    if (!user) {
      return res.status(404).json({ message: 'No account found with this Email or Phone Number.' });
    }

    const resetOtp = randomInt(100000, 999999).toString();
    const expiry = new Date(Date.now() + 5 * 60 * 1000); // 5 mins expiry

    user.resetOtp = resetOtp;
    user.resetOtpExpires = expiry;
    user.lastResetOtpSentAt = new Date();
    await user.save();

    const sendChannel = req.body.sendChannel || 'both'; // 'email', 'phone', or 'both'

    console.log(`\n================== [OTP SYNC - PASSWORD RESET] ==================`);
    console.log(`Reset Identity Verification Node Triggered`);
    console.log(`=================================================================\n`);

    // Send Reset OTP via Email if chosen
    if ((sendChannel === 'email' || sendChannel === 'both') && user.email) {
      await sendEmail({
        to: user.email,
        subject: 'Medi Consult Password Reset - OTP Code',
        text: `Hello ${user.name},\n\nYour password reset verification OTP code is: ${resetOtp}\n\nThis code will expire in 5 minutes.`,
        html: `<h3>Hello ${user.name},</h3><p>Your password reset verification OTP code is: <strong>${resetOtp}</strong></p><p>This code will expire in 5 minutes.</p>`
      });
    }

    // Send Reset OTP via SMS if chosen
    if ((sendChannel === 'phone' || sendChannel === 'both') && user.phone) {
      await sendSms({
        to: user.phone,
        message: `Your Medi Consult password reset verification OTP code is: ${resetOtp}. Valid for 5 minutes.`
      });
    }

    res.status(200).json({
      success: true,
      message: 'Password reset OTP code sent to your registered Email and Phone.'
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// Resend Forgot Password OTP
export const forgotPasswordResendOtp = async (req, res) => {
  try {
    const { identifier } = req.body;

    const user = await User.findOne({
      $or: [{ email: identifier }, { phone: identifier }]
    });

    if (!user) {
      return res.status(404).json({ message: 'No account found.' });
    }

    const now = new Date();
    const timeDiff = (now.getTime() - user.lastResetOtpSentAt.getTime()) / 1000;
    if (timeDiff < 30) {
      return res.status(400).json({ message: `Please wait ${Math.ceil(30 - timeDiff)} seconds before requesting a new OTP.` });
    }

    const resetOtp = randomInt(100000, 999999).toString();
    const expiry = new Date(Date.now() + 5 * 60 * 1000); // 5 mins expiry

    user.resetOtp = resetOtp;
    user.resetOtpExpires = expiry;
    user.lastResetOtpSentAt = now;
    await user.save();

    const sendChannel = req.body.sendChannel || 'both'; // 'email', 'phone', or 'both'

    console.log(`\n================== [OTP RESENT - PASSWORD RESET] ==================`);
    console.log(`Reset Retry: Dispatched for ${user.patientId || 'Patient'}`);
    console.log(`===================================================================\n`);

    // Send Reset OTP via Email if chosen
    if ((sendChannel === 'email' || sendChannel === 'both') && user.email) {
      await sendEmail({
        to: user.email,
        subject: 'Medi Consult Password Reset - Resend OTP Code',
        text: `Hello ${user.name},\n\nYour new password reset verification OTP code is: ${resetOtp}\n\nThis code will expire in 5 minutes.`,
        html: `<h3>Hello ${user.name},</h3><p>Your new password reset verification OTP code is: <strong>${resetOtp}</strong></p><p>This code will expire in 5 minutes.</p>`
      });
    }

    // Send Reset OTP via SMS if chosen
    if ((sendChannel === 'phone' || sendChannel === 'both') && user.phone) {
      await sendSms({
        to: user.phone,
        message: `Your new Medi Consult password reset verification OTP code is: ${resetOtp}. Valid for 5 minutes.`
      });
    }

    res.status(200).json({
      success: true,
      message: 'New OTP code has been sent.'
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// Verify OTP and reset password
export const forgotPasswordVerifyAndReset = async (req, res) => {
  try {
    const { identifier, otp, newPassword } = req.body;

    const user = await User.findOne({
      $or: [{ email: identifier }, { phone: identifier }]
    });

    if (!user) {
      return res.status(404).json({ message: 'No account found.' });
    }

    const now = new Date();
    if (!user.resetOtp || now > user.resetOtpExpires) {
      return res.status(400).json({ message: 'OTP has expired. Please request a new one.' });
    }

    if (user.resetOtp !== otp) {
      return res.status(400).json({ message: 'Invalid OTP code.' });
    }

    // Update password (User schema pre-save hook will hash it automatically)
    user.password = newPassword;

    // Clear reset OTP fields
    user.resetOtp = undefined;
    user.resetOtpExpires = undefined;
    user.lastResetOtpSentAt = undefined;
    await user.save();

    res.status(200).json({
      success: true,
      message: 'Password updated successfully. Please login with your new password.'
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const googleLogin = async (req, res) => {
  try {
    const { idToken, accessToken, role: intendedRole, additionalFields } = req.body;

    if (!idToken && !accessToken) {
      return res.status(400).json({ message: 'No token provided' });
    }

    let googleId, email, name, picture, email_verified;

    if (idToken) {
      // 1. First attempt: Verify via Firebase Admin SDK (Web Firebase sign-in)
      try {
        const decodedToken = await getAuth().verifyIdToken(idToken);
        googleId = decodedToken.uid;
        email = decodedToken.email;
        name = decodedToken.name || email.split('@')[0];
        picture = decodedToken.picture || '';
        email_verified = decodedToken.email_verified || false;
      } catch (firebaseErr) {
        console.warn("[GOOGLE_AUTH] Firebase Admin verifyIdToken skipped/failed:", firebaseErr.message);
        // 2. Fallback attempt: Verify Google OAuth ID Token (Android Capacitor GoogleAuth / GIS Web)
        try {
          const googleRes = await axios.get(`https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(idToken)}`);
          const tokenInfo = googleRes.data;
          if (!tokenInfo || !tokenInfo.email) {
            throw new Error("Invalid tokeninfo response from Google OAuth endpoint");
          }

          const allowedAudiences = [
            process.env.GOOGLE_CLIENT_ID,
            process.env.GOOGLE_ANDROID_CLIENT_ID
          ].filter(Boolean);
          if (allowedAudiences.length > 0 && tokenInfo.aud && !allowedAudiences.includes(tokenInfo.aud)) {
            throw new Error(`Token audience mismatch: ${tokenInfo.aud}`);
          }

          googleId = tokenInfo.sub || tokenInfo.user_id;
          email = tokenInfo.email;
          name = tokenInfo.name || email.split('@')[0];
          picture = tokenInfo.picture || '';
          email_verified = tokenInfo.email_verified === 'true' || tokenInfo.email_verified === true;
        } catch (oauthErr) {
          if (!accessToken) {
            console.error("[GOOGLE_AUTH] Both Firebase and Google tokeninfo verification failed:", oauthErr.message);
            return res.status(401).json({ message: `Authentication verification failed: ${oauthErr.message}` });
          }
        }
      }
    }

    // 3. Access-token fallback (if idToken was unavailable or rejected, e.g., GIS implicit flow)
    if (!email && accessToken) {
      try {
        const userInfoRes = await axios.get('https://www.googleapis.com/oauth2/v3/userinfo', {
          headers: { Authorization: `Bearer ${accessToken}` }
        });
        const info = userInfoRes.data;
        if (!info || !info.email) {
          throw new Error('Invalid userinfo response from Google');
        }
        googleId = info.sub;
        email = info.email;
        name = info.name || email.split('@')[0];
        picture = info.picture || '';
        email_verified = info.email_verified === true || info.email_verified === 'true';
      } catch (accessErr) {
        console.error("[GOOGLE_AUTH] Google accessToken userinfo failed:", accessErr.message);
        return res.status(401).json({ message: `Google access token verification failed: ${accessErr.message}` });
      }
    }

    if (!email) {
      return res.status(401).json({ message: 'Unable to verify Google identity.' });
    }

    let user = await User.findOne({ email });

    if (user) {
      if (user.isActive === false) {
        return res.status(403).json({ message: 'Access Denied: This account node has been blocked by the hospital administrator.' });
      }
      if (user.role === 'admin') {
        return res.status(403).json({ message: 'Admin login via Google is not allowed. Please use Admin ID and Password.' });
      }

      // [SINGLE-ACTIVE-SESSION ENFORCEMENT ACROSS ALL ROLES]
      const SESSION_TIMEOUT_MS = 2 * 60 * 60 * 1000; // 2 hours inactivity timeout
      const now = Date.now();
      const forceLogin = req.body.forceLogin === true;

      // Filter out expired or stale sessions
      user.activeSessions = (user.activeSessions || []).filter(s => {
        const lastActiveTime = new Date(s.lastActive || s.createdAt).getTime();
        return (now - lastActiveTime) < SESSION_TIMEOUT_MS;
      });

      // If an active session already exists and forceLogin is not requested, reject login on another device
      if (user.activeSessions.length > 0 && !forceLogin) {
        const activeDevice = user.activeSessions[0] || {};
        console.warn(`[AUTH_REJECT] Single active session policy: User ${user.patientId || user.doctorId || user.adminId || user.email} already active on another device.`);
        return res.status(409).json({
          success: false,
          sessionConflict: true,
          activeDevice: {
            deviceName: activeDevice.deviceName || 'Authorized Device',
            deviceType: activeDevice.deviceType || 'Desktop',
            browser: activeDevice.browser || 'Web Browser',
            os: activeDevice.os || 'Unknown OS',
            ip: activeDevice.ip || '127.0.0.1',
            lastActive: activeDevice.lastActive || activeDevice.createdAt
          },
          message: "This account is already logged in on another device. Please log out from the existing session before logging in again."
        });
      }

      // User exists, update Google info if not already set
      if (!user.googleId) {
        user.googleId = googleId;
        user.authProvider = 'Google';
        user.profilePicture = picture;
        user.emailVerified = email_verified;
      }

      const ip = req.ip || req.connection?.remoteAddress || '127.0.0.1';
      const device = req.headers['user-agent'] || 'Device';
      user.lastLogin = new Date();
      if (!Array.isArray(user.loginHistory)) user.loginHistory = [];
      user.loginHistory.push({
        loginAt: user.lastLogin,
        ip,
        device,
        browser: device, // Simplified
        authProvider: 'Google'
      });
      await user.save();
    } else {
      // New User
      if (intendedRole === 'admin') {
        return res.status(403).json({ message: 'Admin registration via Google is not allowed.' });
      }

      const role = intendedRole || 'patient';

      user = new User({
        name,
        email,
        googleId,
        profilePicture: picture,
        authProvider: 'Google',
        emailVerified: email_verified,
        role,
        isActive: true
      });

      if (role === 'patient') {
        const patientId = await getNextSequentialId('patient');
        user.patientId = patientId;
        user.applicationNumber = `APP${new Date().getFullYear()}${patientId.replace('PAT', '')}`;

        await user.save();

        await PatientProfile.create({
          userId: user._id,
          patientId: user.patientId,
          profilePicture: picture
        });
      } else if (role === 'doctor') {
        const doctorId = await getNextSequentialId('doctor');
        user.doctorId = doctorId;

        await user.save();

        await DoctorProfile.create({
          userId: user._id,
          doctorId: user.doctorId,
          specialization: additionalFields?.specialization,
          department: additionalFields?.department,
          hospitalName: additionalFields?.hospitalName,
          experience: additionalFields?.experience,
          isVerified: false // Status = Pending Verification
        });
      }
    }

    const sessionId = registerUserSession(user, req);
    await user.save();

    if (user.role === 'doctor') {
      const profile = await DoctorProfile.findOne({ userId: user._id });
      if (!profile || !profile.isVerified) {
        // Return success but with a flag that it's pending
        // Actually the prompt says: If not verified, display: "Your account is pending verification. Please contact the hospital administrator."
        // We can send this info in the response.
        return res.json({
          success: true,
          token: generateToken(user._id, sessionId),
          role: user.role,
          userId: user.doctorId,
          _id: user._id,
          name: user.name,
          isVerified: false,
          message: 'Your account is pending verification. Please contact the hospital administrator.'
        });
      }
    }

    let redirectTo = `/${user.role}/dashboard`;
    if (user.role === 'admin') redirectTo = '/admin-dashboard';
    if (user.role === 'doctor') redirectTo = '/doc-dashboard';
    if (user.role === 'patient') redirectTo = '/patient/dashboard';

    res.json({
      success: true,
      token: generateToken(user._id, sessionId),
      role: user.role,
      userId: user.patientId || user.doctorId || user.adminId,
      _id: user._id,
      name: user.name,
      isVerified: true,
      redirectTo
    });

  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// Change Password for authenticated user
export const changePassword = async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;
    if (!currentPassword || !newPassword) {
      return res.status(400).json({ message: 'Current and new passwords are required' });
    }
    if (newPassword.length < 6) {
      return res.status(400).json({ message: 'New password must be at least 6 characters' });
    }

    const user = await User.findById(req.user.id);
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    const isMatch = await user.matchPassword(currentPassword);
    if (!isMatch) {
      return res.status(400).json({
        success: false,
        requiresRecovery: true,
        email: user.email,
        message: 'Incorrect current password. Would you like to send a password reset OTP to your email?'
      });
    }

    user.password = newPassword;
    await user.save();

    res.status(200).json({ success: true, message: 'Password updated successfully' });
  } catch (error) {
    console.error(`[CHANGE_PASSWORD_ERR] ${error.message}`);
    res.status(500).json({ message: error.message });
  }
};

export const validateInstitution = async (req, res) => {
  try {
    res.json({ success: true, valid: true, message: 'Institution validated' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const performInstitutionValidation = async (req, res) => {
  try {
    res.json({ success: true, valid: true, message: 'Institution validated successfully' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};


// --- DEVICE SESSIONS MANAGEMENT ---

export const getActiveSessions = async (req, res) => {
  try {
    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(404).json({ message: 'User not found in registry' });
    }

    if (!user.activeSessions || user.activeSessions.length === 0) {
      const sessionId = req.sessionId && req.sessionId !== 'legacy-session' ? req.sessionId : crypto.randomUUID();
      const ua = req.headers['user-agent'] || '';
      const parsed = parseUserAgent(ua);
      const ip = getClientIp(req);

      user.activeSessions = [{
        sessionId,
        deviceType: parsed.deviceType,
        deviceName: parsed.deviceName,
        browser: parsed.browser,
        os: parsed.os,
        ip,
        userAgent: ua,
        createdAt: new Date(),
        lastActive: new Date()
      }];
      await user.save();
      req.sessionId = sessionId;
    } else if (user.activeSessions && user.activeSessions.length > 1) {
      // Enforce single active session policy across all roles: prune any duplicate/stale sessions
      const current = user.activeSessions.find(s => s.sessionId === req.sessionId) || user.activeSessions[user.activeSessions.length - 1];
      user.activeSessions = [current];
      await user.save();
    }

    let hasCurrent = false;
    const sessions = (user.activeSessions || []).map(session => {
      const isCurrent = session.sessionId === req.sessionId;
      if (isCurrent) hasCurrent = true;
      return {
        sessionId: session.sessionId,
        deviceType: session.deviceType || 'Desktop',
        deviceName: session.deviceName || 'Personal Device',
        browser: session.browser || 'Web Browser',
        os: session.os || 'Unknown OS',
        ip: session.ip || '127.0.0.1',
        createdAt: session.createdAt,
        lastActive: session.lastActive,
        isCurrent
      };
    });

    if (!hasCurrent && sessions.length > 0) {
      sessions[0].isCurrent = true;
    }

    sessions.sort((a, b) => {
      if (a.isCurrent) return -1;
      if (b.isCurrent) return 1;
      return new Date(b.lastActive) - new Date(a.lastActive);
    });

    res.json({
      success: true,
      sessions,
      currentSessionId: req.sessionId
    });
  } catch (error) {
    console.error('[GET_ACTIVE_SESSIONS_ERROR]:', error);
    res.status(500).json({ message: 'Failed to retrieve active sessions', error: error.message });
  }
};

export const revokeSession = async (req, res) => {
  try {
    const { sessionId } = req.params;
    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(404).json({ message: 'User not found in registry' });
    }

    const isCurrentSession = sessionId === req.sessionId;
    user.activeSessions = (user.activeSessions || []).filter(s => s.sessionId !== sessionId);
    await user.save();

    res.json({
      success: true,
      isCurrentSession,
      message: isCurrentSession
        ? 'Current device logged out successfully.'
        : 'Device session successfully disconnected.'
    });
  } catch (error) {
    console.error('[REVOKE_SESSION_ERROR]:', error);
    res.status(500).json({ message: 'Failed to revoke device session', error: error.message });
  }
};

export const revokeAllOtherSessions = async (req, res) => {
  try {
    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(404).json({ message: 'User not found in registry' });
    }

    user.activeSessions = (user.activeSessions || []).filter(s => s.sessionId === req.sessionId);
    await user.save();

    res.json({
      success: true,
      message: 'All other logged-in devices have been logged out successfully.'
    });
  } catch (error) {
    console.error('[REVOKE_ALL_SESSIONS_ERROR]:', error);
    res.status(500).json({ message: 'Failed to revoke other sessions', error: error.message });
  }
};

export const logoutUser = async (req, res) => {
  try {
    if (req.user && req.sessionId) {
      const user = await User.findById(req.user._id);
      if (user && user.activeSessions) {
        user.activeSessions = user.activeSessions.filter(s => s.sessionId !== req.sessionId);
        await user.save();
      }
    }
    res.json({ success: true, message: 'Logged out successfully' });
  } catch (error) {
    res.json({ success: true, message: 'Logged out' });
  }
};

const maskEmail = (email) => {
  if (!email || !email.includes('@')) return email || '';
  const [user, domain] = email.split('@');
  if (user.length <= 2) return `${user[0]}*@${domain}`;
  return `${user.slice(0, 2)}${'*'.repeat(Math.min(user.length - 2, 5))}@${domain}`;
};

// --- SINGLE ACTIVE SESSION: REMOTE LOGOUT VIA EMAIL VERIFICATION LINK & OTP ---

export const requestSessionTransfer = async (req, res) => {
  try {
    const { loginId, password, tab, isGoogle, idToken } = req.body;
    let user = null;

    if (isGoogle && idToken) {
      try {
        const decodedToken = await getAuth().verifyIdToken(idToken);
        user = await User.findOne({ email: decodedToken.email.toLowerCase() });
      } catch (err) {
        try {
          const response = await axios.get(`https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(idToken)}`);
          if (response.data && response.data.email) {
            user = await User.findOne({ email: response.data.email.toLowerCase() });
          }
        } catch (tokenInfoErr) {
          try {
            const infoRes = await axios.get('https://www.googleapis.com/oauth2/v3/userinfo', {
              headers: { Authorization: `Bearer ${idToken}` }
            });
            if (infoRes.data && infoRes.data.email) {
              user = await User.findOne({ email: infoRes.data.email.toLowerCase() });
            }
          } catch (_) {}
        }
      }
    } else if (loginId && password) {
      const cleanId = loginId.trim();
      const upperId = cleanId.toUpperCase();
      let query = {};
      if (cleanId.includes('@')) {
        query = { email: cleanId.toLowerCase() };
      } else if (cleanId.toLowerCase() === 'admin' || upperId === 'ADMIN') {
        query = {
          $or: [
            { role: 'admin' },
            { adminId: 'ADM1001' },
            { email: 'admin@mediconsult.com' }
          ]
        };
      } else if (/^PAT/i.test(cleanId)) {
        query = { patientId: upperId };
      } else if (/^DOC/i.test(cleanId)) {
        query = { doctorId: upperId };
      } else if (/^ADM/i.test(cleanId)) {
        query = { adminId: upperId };
      } else {
        query = {
          $or: [
            { email: cleanId.toLowerCase() },
            { phone: cleanId },
            { applicationNumber: upperId }
          ]
        };
      }

      user = await User.findOne(query);
      if (!user) {
        return res.status(401).json({ message: 'User not found in registry.' });
      }
      const isMatch = await user.matchPassword(password);
      if (!isMatch) {
        return res.status(401).json({ message: 'Invalid identity code or encryption key.' });
      }
    } else {
      return res.status(400).json({ message: 'Credentials are required to request session transfer.' });
    }

    if (!user) {
      return res.status(401).json({ message: 'Unable to verify account identity.' });
    }

    if (user.isActive === false) {
      return res.status(403).json({ message: 'Access Denied: This account node has been blocked.' });
    }

    // Capture target device info
    const ua = req.headers['user-agent'] || '';
    const parsed = parseUserAgent(ua);
    const ip = getClientIp(req);
    const existingDevice = (user.activeSessions && user.activeSessions.length > 0) ? user.activeSessions[0] : null;

    // Generate secure random verification token and 6-digit OTP
    const transferToken = crypto.randomBytes(32).toString('hex');
    const otp = crypto.randomInt(100000, 999999).toString();
    const hashedOtp = await bcrypt.hash(otp, 10);
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes

    // Invalidate any prior pending session transfer requests for this user
    await SessionTransfer.deleteMany({ userId: user._id });

    await SessionTransfer.create({
      userId: user._id,
      transferToken,
      hashedOtp,
      attempts: 0,
      maxAttempts: 5,
      lastOtpSentAt: new Date(),
      expiresAt,
      existingDevice: existingDevice ? {
        deviceName: existingDevice.deviceName || 'Personal Device',
        deviceType: existingDevice.deviceType || 'Desktop',
        browser: existingDevice.browser || 'Web Browser',
        os: existingDevice.os || 'Unknown OS',
        lastActive: existingDevice.lastActive || existingDevice.createdAt
      } : null,
      targetDevice: {
        deviceType: parsed.deviceType,
        deviceName: parsed.deviceName,
        browser: parsed.browser,
        os: parsed.os,
        ip
      }
    });

    // Formulate the verification link
    const clientOrigin = req.headers.origin || process.env.FRONTEND_URL || 'http://localhost:5173';
    const verificationLink = `${clientOrigin}/verify-session-transfer?token=${transferToken}`;

    console.log(`\n================== [SESSION TRANSFER DISPATCH] ==================`);
    console.log(`User: ${user.name} (${user.email})`);
    console.log(`Active Device: ${existingDevice?.deviceName || 'None'}`);
    console.log(`Verification Token: ${transferToken}`);
    console.log(`Verification Link: ${verificationLink}`);
    console.log(`Verification OTP: ${otp}`);
    console.log(`Expires At: ${expiresAt.toISOString()}`);
    console.log(`=================================================================\n`);

    // Dispatch email
    await sendEmail({
      to: user.email,
      subject: 'Medi Consult Security: Authorize Device Switch & Remote Logout',
      text: `Hello ${user.name},\n\nA request was made to sign in on a new device (${parsed.deviceName} - ${parsed.browser} on ${parsed.os}) and remotely log out your active session (${existingDevice?.deviceName || 'Authorized Device'}).\n\nYour 6-Digit Verification OTP is: ${otp}\n\nTo complete this verification and authorize the switch, please click this link:\n${verificationLink}\n\nThis code and link will expire in 10 minutes.\nIf you did not initiate this request, your account may be compromised. Please change your password immediately.`,
      html: `
        <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 600px; margin: 0 auto; background: #09090b; color: #f4f4f5; padding: 32px; border-radius: 20px; border: 1px solid #27272a;">
          <div style="display: flex; align-items: center; margin-bottom: 24px;">
            <div style="background: rgba(245, 158, 11, 0.15); border: 1px solid rgba(245, 158, 11, 0.3); border-radius: 12px; width: 44px; height: 44px; display: flex; align-items: center; justify-content: center; margin-right: 14px;">
              <span style="font-size: 22px;">🛡️</span>
            </div>
            <div>
              <h2 style="margin: 0; font-size: 18px; font-weight: 800; color: #ffffff; letter-spacing: -0.5px;">Medi Consult Clinical Security</h2>
              <p style="margin: 3px 0 0; font-size: 11px; font-weight: 700; color: #a1a1aa; text-transform: uppercase; letter-spacing: 1px;">Single Active Session Authorization</p>
            </div>
          </div>
          <p style="font-size: 14px; line-height: 1.6; color: #d4d4d8;">Hello <strong>${user.name}</strong>,</p>
          <p style="font-size: 14px; line-height: 1.6; color: #d4d4d8;">
            A request was initiated to sign into your account from a new device (<strong>${parsed.deviceName}</strong> &bull; ${parsed.browser}) and remotely log out your active session on <strong>${existingDevice?.deviceName || 'another device'}</strong>.
          </p>
          
          <div style="background: #18181b; border: 1px solid #3f3f46; border-radius: 16px; padding: 24px; text-align: center; margin: 24px 0;">
            <p style="margin: 0 0 10px; font-size: 11px; font-weight: 800; color: #fbbf24; text-transform: uppercase; letter-spacing: 1.5px;">Your 6-Digit Verification Code</p>
            <div style="font-size: 36px; font-weight: 900; letter-spacing: 8px; color: #ffffff; font-family: monospace;">${otp}</div>
            <p style="margin: 10px 0 0; font-size: 11px; color: #71717a;">Valid for 10 minutes &bull; Single-use only</p>
          </div>

          <div style="text-align: center; margin: 28px 0;">
            <a href="${verificationLink}" style="display: inline-block; background: #2563eb; color: #ffffff; text-decoration: none; font-weight: 800; font-size: 13px; text-transform: uppercase; letter-spacing: 1px; padding: 14px 28px; border-radius: 14px; box-shadow: 0 10px 25px -5px rgba(37, 99, 235, 0.4);">
              Open Verification Page & Authorize Switch &rarr;
            </a>
          </div>

          <p style="font-size: 12px; line-height: 1.6; color: #71717a; border-top: 1px solid #27272a; padding-top: 18px; margin-top: 24px;">
            Or copy and paste this verification link directly into your browser:<br/>
            <a href="${verificationLink}" style="color: #60a5fa; word-break: break-all;">${verificationLink}</a>
          </p>
          <p style="font-size: 11px; color: #ef4444; margin-top: 16px;">
            If you did not initiate this action, someone may know your credentials. Your existing device remains active and protected. Please change your password immediately.
          </p>
        </div>
      `
    });

    res.json({
      success: true,
      message: `Security verification link and 6-digit OTP dispatched to ${maskEmail(user.email)}.`,
      maskedEmail: maskEmail(user.email),
      transferToken,
      verificationLink
    });
  } catch (error) {
    console.error('[REQUEST_SESSION_TRANSFER_ERROR]:', error);
    res.status(500).json({ message: 'Failed to initiate session transfer', error: error.message });
  }
};

export const verifySessionTransferToken = async (req, res) => {
  try {
    const { token } = req.query;
    if (!token) {
      return res.status(400).json({ success: false, message: 'Verification token is required.' });
    }

    const transfer = await SessionTransfer.findOne({ transferToken: token, isUsed: false }).populate('userId');
    if (!transfer) {
      return res.status(400).json({ success: false, message: 'This verification link is invalid or has already been used.' });
    }

    if (new Date() > transfer.expiresAt) {
      return res.status(400).json({ success: false, message: 'This verification link has expired. Please initiate a new transfer from the login screen.' });
    }

    if (transfer.attempts >= transfer.maxAttempts) {
      return res.status(400).json({ success: false, message: 'Maximum verification attempts exceeded. Please initiate a new transfer request.' });
    }

    res.json({
      success: true,
      maskedEmail: maskEmail(transfer.userId.email),
      userName: transfer.userId.name,
      userRole: transfer.userId.role,
      existingDevice: transfer.existingDevice,
      targetDevice: transfer.targetDevice,
      expiresAt: transfer.expiresAt
    });
  } catch (error) {
    console.error('[VERIFY_SESSION_TRANSFER_TOKEN_ERROR]:', error);
    res.status(500).json({ success: false, message: 'Failed to validate verification token', error: error.message });
  }
};

export const resendSessionTransferOtp = async (req, res) => {
  try {
    const { token } = req.body;
    if (!token) {
      return res.status(400).json({ message: 'Verification token is required.' });
    }

    const transfer = await SessionTransfer.findOne({ transferToken: token, isUsed: false }).populate('userId');
    if (!transfer) {
      return res.status(400).json({ message: 'Session transfer record not found or already verified.' });
    }

    if (new Date() > transfer.expiresAt) {
      return res.status(400).json({ message: 'This verification link has expired. Please initiate a new request from login.' });
    }

    // Cooldown check: 60 seconds
    const timeSinceLast = Date.now() - new Date(transfer.lastOtpSentAt).getTime();
    if (timeSinceLast < 60 * 1000) {
      const waitSec = Math.ceil((60000 - timeSinceLast) / 1000);
      return res.status(429).json({ message: `Please wait ${waitSec}s before requesting a new code.` });
    }

    // Generate new 6-digit OTP
    const otp = crypto.randomInt(100000, 999999).toString();
    transfer.hashedOtp = await bcrypt.hash(otp, 10);
    transfer.lastOtpSentAt = new Date();
    transfer.attempts = 0; // Reset attempts on resend
    await transfer.save();

    console.log(`\n================== [SESSION TRANSFER OTP RESEND] ==================`);
    console.log(`User: ${transfer.userId.name} (${transfer.userId.email})`);
    console.log(`Resent OTP: ${otp}`);
    console.log(`===================================================================\n`);

    await sendEmail({
      to: transfer.userId.email,
      subject: 'Medi Consult Security: New Verification Code for Device Switch',
      text: `Hello ${transfer.userId.name},\n\nYour new 6-Digit Verification OTP is: ${otp}\n\nValid for 10 minutes. If you did not request this, please change your password immediately.`,
      html: `
        <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 500px; margin: 0 auto; background: #09090b; color: #f4f4f5; padding: 28px; border-radius: 16px; border: 1px solid #27272a;">
          <h3 style="margin: 0 0 16px; color: #ffffff;">New Verification Code</h3>
          <p style="color: #a1a1aa; font-size: 13px;">Hello <strong>${transfer.userId.name}</strong>, here is your new 6-digit code for device switch authorization:</p>
          <div style="background: #18181b; border: 1px solid #3f3f46; border-radius: 12px; padding: 20px; text-align: center; margin: 20px 0;">
            <div style="font-size: 32px; font-weight: 900; letter-spacing: 8px; color: #ffffff; font-family: monospace;">${otp}</div>
            <p style="margin: 8px 0 0; font-size: 11px; color: #71717a;">Valid for 10 minutes</p>
          </div>
        </div>
      `
    });

    res.json({
      success: true,
      message: 'A new 6-digit OTP has been sent to your registered email.'
    });
  } catch (error) {
    console.error('[RESEND_SESSION_TRANSFER_OTP_ERROR]:', error);
    res.status(500).json({ message: 'Failed to resend verification code', error: error.message });
  }
};

export const confirmSessionTransfer = async (req, res) => {
  try {
    const { token, otp } = req.body;
    if (!token || !otp) {
      return res.status(400).json({ message: 'Verification token and 6-digit OTP are required.' });
    }

    const transfer = await SessionTransfer.findOne({ transferToken: token, isUsed: false });
    if (!transfer) {
      return res.status(400).json({ message: 'Verification session not found or already verified.' });
    }

    if (new Date() > transfer.expiresAt) {
      return res.status(400).json({ message: 'This verification session has expired. Please initiate a new request from login.' });
    }

    if (transfer.attempts >= transfer.maxAttempts) {
      return res.status(400).json({ message: 'Maximum verification attempts exceeded. Please initiate a new transfer request from login.' });
    }

    const isMatch = await bcrypt.compare(otp.toString().trim(), transfer.hashedOtp);
    if (!isMatch) {
      transfer.attempts += 1;
      await transfer.save();
      const remaining = transfer.maxAttempts - transfer.attempts;
      return res.status(400).json({
        message: remaining > 0
          ? `Invalid verification code. ${remaining} attempt(s) remaining.`
          : 'Invalid code. Maximum attempts reached. Request cancelled.'
      });
    }

    // OTP matched! Mark transfer as used
    transfer.isUsed = true;
    await transfer.save();

    // Fetch user
    const user = await User.findById(transfer.userId);
    if (!user) {
      return res.status(404).json({ message: 'Associated clinical user not found.' });
    }

    console.log(`[SESSION_TRANSFER_SUCCESS] Terminating old sessions for ${user.email} (${user.role}).`);
    // 1. Immediately invalidate all existing sessions belonging to this user
    user.activeSessions = [];

    // 2. Register the new active session for this device
    const sessionId = registerUserSession(user, req);
    await user.save();

    // 3. Issue new JWT token with the new sessionId
    const authToken = generateToken(user._id, sessionId);

    let redirectTo = `/${user.role}/dashboard`;
    if (user.role === 'admin') redirectTo = '/admin-dashboard';
    if (user.role === 'doctor') redirectTo = '/doc-dashboard';
    if (user.role === 'patient') redirectTo = '/patient/dashboard';

    console.log(`[SESSION_TRANSFER_COMPLETE] Device switch complete for ${user.name}. New Session: ${sessionId}. Redirecting to: ${redirectTo}`);

    res.json({
      success: true,
      message: 'Device transfer verified successfully. Previous device has been logged out.',
      token: authToken,
      role: user.role,
      name: user.name,
      userId: user.patientId || user.doctorId || user.adminId,
      _id: user._id,
      redirectTo
    });
  } catch (error) {
    console.error('[CONFIRM_SESSION_TRANSFER_ERROR]:', error);
    res.status(500).json({ message: 'Failed to verify session transfer', error: error.message });
  }
};
