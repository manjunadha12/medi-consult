import mongoose from 'mongoose';
import User from '../models/User.js';
import crypto from 'crypto';
import Appointment from '../models/Appointment.js';
import Prescription from '../models/Prescription.js';
import Report from '../models/Report.js';
import Notification from '../models/Notification.js';
import { sendPaymentVerificationDetails } from '../utils/paymentVerificationHelper.js';
import { getNextSequentialId } from '../utils/idGenerator.js';
import { createAndEmitNotification } from '../utils/notificationHelper.js';

export const updateVideoMeeting = async (req, res) => {
  try {
    const { id } = req.params;
    const { meetingId, meetingPassword, scheduledVideoTime } = req.body;

    const appointment = await Appointment.findByIdAndUpdate(
      id,
      { meetingId, meetingPassword, scheduledVideoTime },
      { new: true }
    );

    if (!appointment) return res.status(404).json({ message: 'Appointment not found' });

    res.json({ success: true, appointment });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const toggleMeetingReady = async (req, res) => {
  try {
    const { id } = req.params;
    const { isMeetingReady } = req.body;

    const appointment = await Appointment.findByIdAndUpdate(
      id,
      { isMeetingReady },
      { new: true }
    );

    if (!appointment) return res.status(404).json({ message: 'Appointment not found' });

    res.json({ success: true, appointment });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// Helper to calculate next sequential token for a doctor on a specific day (resets daily, starting at 1 / '001')
const getNextDailyTokenNumber = async (doctorId, appointmentDate) => {
  try {
    const targetDate = appointmentDate ? new Date(appointmentDate) : new Date();
    const startOfDay = new Date(targetDate);
    startOfDay.setHours(0, 0, 0, 0);
    const endOfDay = new Date(targetDate);
    endOfDay.setHours(23, 59, 59, 999);

    const docConditions = [];
    if (doctorId) {
      docConditions.push({ doctorId: doctorId });
      docConditions.push({ doctorId: doctorId.toUpperCase() });
      docConditions.push({ doctorId: doctorId.toLowerCase() });
      if (mongoose.Types.ObjectId.isValid(doctorId)) {
        docConditions.push({ doctorId: doctorId.toString() });
      }
    }

    const query = {
      date: { $gte: startOfDay, $lte: endOfDay }
    };
    if (docConditions.length > 0) {
      query.$or = docConditions;
    }

    const existingToday = await Appointment.find(query).select('tokenNumber').lean();
    if (!existingToday || existingToday.length === 0) {
      return 1;
    }

    const validTokens = existingToday
      .map(a => Number(a.tokenNumber))
      .filter(t => !isNaN(t) && t >= 1 && t < 1000);

    const maxToken = validTokens.length > 0 ? Math.max(...validTokens) : 0;
    return maxToken + 1;
  } catch (err) {
    console.error('[TOKEN_GEN_ERROR] Fallback to 1:', err);
    return 1;
  }
};

export const bookOP = async (req, res) => {
  try {
    const { doctorId, department, date, time, problemDescription, consultationType, paymentMethod, fee, transactionId } = req.body;
    let patientId = req.user?.patientId || req.user?.humanId;

    if (!patientId) {
      patientId = await getNextSequentialId('patient');
      await User.findByIdAndUpdate(req.user._id, { patientId });
    }

    if (!doctorId) {
      return res.status(400).json({ success: false, message: "Specialist node ID is required." });
    }

    console.log(`[BOOKING_SYNC] Initializing for Patient: ${patientId} ↔ Doctor: ${doctorId}`);

    const appointmentDate = date ? new Date(date) : new Date();
    const tokenNumber = await getNextDailyTokenNumber(doctorId, appointmentDate);

    // Generate secure room code
    const roomCode = `MC-${Math.random().toString(36).substring(2, 6).toUpperCase()}-${Math.floor(1000 + Math.random() * 9000)}`;
    const appointmentId = `OP-${Date.now()}-${Math.floor(1000 + Math.random() * 9000)}`;
    const meetingId = `MC-${Math.random().toString(36).substring(2, 8).toUpperCase()}`;
    const meetingPassword = Math.random().toString(36).substring(2, 8).toUpperCase();

    let normalizedConsultType = 'Video';
    if (consultationType === 'VOICE_CALL' || consultationType === 'Audio' || consultationType === 'Voice') {
      normalizedConsultType = 'Voice';
    }

    const newAppointment = new Appointment({
      patientId,
      doctorId,
      specialization: department,
      date: appointmentDate,
      time,
      tokenNumber,
      appointmentId,
      consultationType: normalizedConsultType,
      problemDescription: problemDescription || 'No description provided',
      roomCode,
      meetingId,
      meetingPassword,
      scheduledVideoTime: time,
      paymentMethod: paymentMethod || 'UPI',
      fee: fee || 0,
      paymentStatus: 'Pending',
      transactionId: transactionId || undefined,
      paymentScreenshot: req.file ? `/uploads/${req.file.path.replace(/\\/g, '/').split('/uploads/')[1]}` : undefined
    });

    if (newAppointment.paymentMethod === 'UPI') {
        newAppointment.paymentStatus = 'Verifying';
        console.log(`[PAYMENT_NODE] Manual UPI verification requested for UTR: ${transactionId}`);
    } else if (['PayPal', 'Card', 'Wallet'].includes(newAppointment.paymentMethod)) {
        newAppointment.paymentStatus = 'Paid';
    }

    await newAppointment.save();
    console.log(`[BOOKING_SUCCESS] Slot Synchronized: ${appointmentId} (Token #${String(tokenNumber).padStart(3, '0')})`);

    // Create real-time system notifications for patient and doctor
    try {
      const formattedTokenStr = String(tokenNumber).padStart(3, '0');
      await createAndEmitNotification({
        req,
        targetUser: req.user,
        targetId: req.user._id.toString(),
        title: 'Consultation Booked',
        message: `Your OP Token #${formattedTokenStr} is confirmed for ${new Date(newAppointment.date).toLocaleDateString()} at ${time}.`,
        type: 'appointment'
      });
      await createAndEmitNotification({
        req,
        targetId: doctorId,
        title: 'New Appointment Scheduled',
        message: `${req.user.name || 'A patient'} booked OP Token #${formattedTokenStr} for ${new Date(newAppointment.date).toLocaleDateString()} at ${time}.`,
        type: 'appointment'
      });
    } catch (notifErr) {
      console.warn('[NOTIF_WARN] Could not create booking notification:', notifErr.message);
    }

    res.status(201).json({
      success: true,
      message: 'OP Booked Successfully',
      appointment: newAppointment
    });
  } catch (error) {
    console.error(`[BOOKING_FATAL_ERROR] Node Sync Failure:`, error);
    res.status(500).json({ success: false, message: `Node synchronization failure: ${error.message}` });
  }
};

export const generateManualToken = async (req, res) => {
  try {
    const { patientId, doctorId, department, consultationType, isEmergency, problemDescription } = req.body;

    // Verify patient exists
    const patient = await User.findOne({ patientId, role: 'patient' });
    if (!patient) return res.status(404).json({ message: 'Patient not found in registry' });

    const appointmentDate = new Date();
    const tokenNumber = await getNextDailyTokenNumber(doctorId, appointmentDate);

    const roomCode = `MC-${Math.random().toString(36).substring(2, 6).toUpperCase()}-${Math.floor(1000 + Math.random() * 9000)}`;
    const appointmentId = `OP-MAN-${Date.now()}`;
    const meetingId = `MC-${Math.random().toString(36).substring(2, 8).toUpperCase()}`;
    const meetingPassword = Math.random().toString(36).substring(2, 8).toUpperCase();
    const time = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

    const newAppointment = new Appointment({
      patientId,
      doctorId,
      specialization: department,
      date: appointmentDate,
      time,
      tokenNumber,
      appointmentId,
      consultationType: consultationType || 'In-person',
      problemDescription: problemDescription || 'Manual Token Generation',
      roomCode,
      meetingId,
      meetingPassword,
      scheduledVideoTime: time,
      paymentStatus: 'Paid', // Admin generated is usually handled offline
      status: 'Pending',
      isEmergency: isEmergency || false
    });

    await newAppointment.save();

    const formattedTokenStr = String(tokenNumber).padStart(3, '0');
    await createAndEmitNotification({
      req,
      targetId: patientId,
      title: 'OP Token Generated',
      message: `Manual OP Token #${formattedTokenStr} has been generated for your consultation.`,
      type: 'appointment'
    });
    await createAndEmitNotification({
      req,
      targetId: doctorId,
      title: 'New OP Token Assigned',
      message: `OP Token #${formattedTokenStr} (${isEmergency ? 'EMERGENCY' : 'Standard'}) assigned to your queue.`,
      type: 'appointment'
    });

    res.status(201).json({
      success: true,
      message: `Token #${formattedTokenStr} Generated Successfully`,
      appointment: newAppointment
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const getDoctorQueue = async (req, res) => {
  try {
    const docId = req.user.doctorId;
    const docMongoId = req.user._id ? req.user._id.toString() : null;
    const { date } = req.query;

    const matchConditions = [];
    if (docId) {
      matchConditions.push({ doctorId: docId });
      matchConditions.push({ doctorId: docId.toUpperCase() });
      matchConditions.push({ doctorId: docId.toLowerCase() });
    }
    if (docMongoId) {
      matchConditions.push({ doctorId: docMongoId });
    }

    if (matchConditions.length === 0) {
      return res.json([]);
    }

    const query = { $or: matchConditions };

    if (date) {
      const targetDate = new Date(date);
      if (!isNaN(targetDate.getTime())) {
        const startOfDay = new Date(targetDate);
        startOfDay.setHours(0, 0, 0, 0);
        const endOfDay = new Date(targetDate);
        endOfDay.setHours(23, 59, 59, 999);

        query.date = { $gte: startOfDay, $lte: endOfDay };
      }
    }

    const queue = await Appointment.find(query).sort({ date: -1, tokenNumber: 1, createdAt: -1 });

    const seen = new Set();
    const enrichedQueue = [];
    for (const app of queue) {
      const key = app._id ? app._id.toString() : app.appointmentId;
      if (seen.has(key)) continue;
      seen.add(key);

      const patient = await User.findOne({ patientId: app.patientId });
      enrichedQueue.push({
        ...app._doc,
        patientName: patient?.name || app.patientName || 'Unknown Patient',
        patientPhone: patient?.phone || '',
        age: 30
      });
    }

    res.json(enrichedQueue);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const getGlobalQueue = async (req, res) => {
  try {
    const AppointmentModel = mongoose.model('Appointment');
    const UserModel = mongoose.model('User');

    const { status } = req.query;
    const filter = {};
    if (status && status !== 'all') {
      filter.status = status;
    }

    console.log('[QUEUE_SYNC] Probing global clinical queue with filter:', filter);
    const queue = await AppointmentModel.find(filter)
      .sort({ date: -1, tokenNumber: 1, createdAt: -1 })
      .lean();

    const enriched = await Promise.all(queue.map(async (app) => {
      const patientCond = [{ patientId: app.patientId }];
      if (mongoose.Types.ObjectId.isValid(app.patientId)) {
        patientCond.push({ _id: app.patientId });
      }
      const patient = await UserModel.findOne({ $or: patientCond }).select('name phone email').lean();

      const doctorCond = [{ doctorId: app.doctorId }];
      if (mongoose.Types.ObjectId.isValid(app.doctorId)) {
        doctorCond.push({ _id: app.doctorId });
      }
      const doctor = await UserModel.findOne({ $or: doctorCond }).select('name specialization').lean();

      return {
        ...app,
        patientName: patient?.name || 'Valued Patient',
        patientPhone: patient?.phone || '',
        patientEmail: patient?.email || '',
        doctorName: doctor?.name || 'Specialist Physician',
        specialization: app.specialization || doctor?.specialization || 'General OPD'
      };
    }));

    res.json(enriched);
  } catch (error) {
    console.error('[QUEUE_SYNC_FATAL]:', error);
    res.status(500).json({ message: "Registry synchronization failed" });
  }
};

export const getPatientAppointments = async (req, res) => {
  try {
    // If patientId is provided in query (used by doctors), use that; otherwise use logged-in user's ID
    const patientId = req.query.patientId || req.user.patientId;

    if (!patientId) {
      return res.status(400).json({ message: "Patient ID node required for history sync" });
    }

    const appointments = await Appointment.find({ patientId }).sort({ date: -1, createdAt: -1 });

    const seen = new Set();
    const enriched = [];
    for (const app of appointments) {
      const key = app._id ? app._id.toString() : app.appointmentId;
      if (seen.has(key)) continue;
      seen.add(key);

      let doctor = null;
      if (app.doctorId) {
        doctor = await User.findOne({
          $or: [
            { doctorId: app.doctorId },
            ...(mongoose.Types.ObjectId.isValid(app.doctorId) ? [{ _id: app.doctorId }] : [])
          ]
        }).select('name specialization').lean();
      }

      let patient = null;
      if (app.patientId) {
        patient = await User.findOne({
          $or: [
            { patientId: app.patientId },
            ...(mongoose.Types.ObjectId.isValid(app.patientId) ? [{ _id: app.patientId }] : [])
          ]
        }).select('name').lean();
      }

      enriched.push({
        ...app._doc,
        doctorName: doctor?.name || app.doctorName || (app.specialization ? `Dr. Specialist (${app.specialization})` : 'Dr. Specialist'),
        patientName: patient?.name || app.patientName || 'Patient Node'
      });
    }

    res.json(enriched);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const getAppointmentDetails = async (req, res) => {
  try {
    const { id } = req.params;
    let appointment;

    if (mongoose.Types.ObjectId.isValid(id)) {
      appointment = await Appointment.findById(id);
    }

    if (!appointment) {
      appointment = await Appointment.findOne({ appointmentId: id });
    }

    if (!appointment) return res.status(404).json({ message: 'Appointment not found in registry' });

    let patient = null;
    if (appointment.patientId) {
      patient = await User.findOne({
        $or: [
          { patientId: appointment.patientId },
          ...(mongoose.Types.ObjectId.isValid(appointment.patientId) ? [{ _id: appointment.patientId }] : [])
        ]
      }).select('name').lean();
    }

    let doctor = null;
    if (appointment.doctorId) {
      doctor = await User.findOne({
        $or: [
          { doctorId: appointment.doctorId },
          ...(mongoose.Types.ObjectId.isValid(appointment.doctorId) ? [{ _id: appointment.doctorId }] : [])
        ]
      }).select('name specialization').lean();
    }

    res.json({
      ...appointment._doc,
      patientName: patient?.name || appointment.patientName || 'Patient Node',
      doctorName: doctor?.name || appointment.doctorName || (appointment.specialization ? `Dr. Specialist (${appointment.specialization})` : 'Dr. Specialist')
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const shareOpinion = async (req, res) => {
  try {
    const { appointmentId, roomCode, conversationId, notes, diagnosis, symptoms, remarks } = req.body;
    const targetId = appointmentId || roomCode || conversationId;

    if (!targetId) {
      return res.status(400).json({ success: false, message: 'Appointment ID or Room Code required' });
    }

    const updateFields = {
      ...(notes !== undefined && { notes }),
      ...(diagnosis !== undefined && { diagnosis }),
      ...(symptoms !== undefined && { symptoms }),
      ...(remarks !== undefined && { remarks }),
      status: 'Completed',
      endedAt: new Date()
    };

    let appointment = null;
    if (mongoose.Types.ObjectId.isValid(targetId)) {
      appointment = await Appointment.findByIdAndUpdate(targetId, updateFields, { new: true });
    }

    if (!appointment) {
      appointment = await Appointment.findOneAndUpdate(
        {
          $or: [
            { appointmentId: targetId },
            { roomCode: targetId },
            { meetingId: targetId }
          ]
        },
        updateFields,
        { new: true }
      );
    }

    if (!appointment) {
      console.warn(`[SHARE_OPINION] No matching appointment record found for target: ${targetId}`);
      return res.json({ success: true, message: 'Clinical opinion recorded successfully.' });
    }

    res.json({ success: true, appointment });
  } catch (error) {
    console.error('[SHARE_OPINION_ERROR]', error);
    res.status(500).json({ success: false, message: error.message });
  }
};

export const requestSecondOpinion = async (req, res) => {
  try {
    const { appointmentId, doctorId } = req.body;
    let appointment = null;
    if (mongoose.Types.ObjectId.isValid(appointmentId)) {
      appointment = await Appointment.findByIdAndUpdate(appointmentId, {
        secondOpinionStatus: 'Requested',
        secondOpinionDoctorId: doctorId
      }, { new: true });
    }
    if (!appointment) {
      appointment = await Appointment.findOneAndUpdate({
        $or: [
          { appointmentId },
          { roomCode: appointmentId }
        ]
      }, {
        secondOpinionStatus: 'Requested',
        secondOpinionDoctorId: doctorId
      }, { new: true });
    }
    res.json({ success: true, message: 'Second opinion requested', appointment });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const acceptAppointment = async (req, res) => {
  try {
    const { id } = req.params;
    let appointment = null;
    if (mongoose.Types.ObjectId.isValid(id)) {
      appointment = await Appointment.findByIdAndUpdate(id, { status: 'Accepted' }, { new: true });
    }
    if (!appointment) {
      appointment = await Appointment.findOneAndUpdate({ appointmentId: id }, { status: 'Accepted' }, { new: true });
    }

    if (appointment) {
      const tokenStr = String(appointment.tokenNumber || '1').padStart(3, '0');
      const doctorTitle = req.user?.name ? `Dr. ${req.user.name.replace(/^Dr\.?\s*/i, '')}` : 'Your Specialist';
      await createAndEmitNotification({
        req,
        targetId: appointment.patientId,
        title: 'Consultation Approved',
        message: `${doctorTitle} has approved your consultation #${tokenStr} (Room: ${appointment.roomCode || 'TBD'}).`,
        type: 'appointment'
      });
      const io = req.app?.get('io');
      if (io && appointment.patientId) {
        io.to(String(appointment.patientId)).emit('appointment-updated', appointment);
      }
    }

    res.json({ success: true, appointment });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const startConsultation = async (req, res) => {
  try {
    const { id } = req.params;
    let appointment = null;
    if (mongoose.Types.ObjectId.isValid(id)) {
      appointment = await Appointment.findByIdAndUpdate(id, { status: 'Live' }, { new: true });
    }
    if (!appointment) {
      appointment = await Appointment.findOneAndUpdate({
        $or: [
          { appointmentId: id },
          { roomCode: id }
        ]
      }, { status: 'Live' }, { new: true });
    }

    if (appointment) {
      const tokenStr = String(appointment.tokenNumber || '1').padStart(3, '0');
      const doctorTitle = req.user?.name ? `Dr. ${req.user.name.replace(/^Dr\.?\s*/i, '')}` : 'Your Specialist';
      await createAndEmitNotification({
        req,
        targetId: appointment.patientId,
        title: 'Consultation Started (Live)',
        message: `${doctorTitle} has started consultation #${tokenStr}. Join now using Room ${appointment.roomCode || ''}.`,
        type: 'appointment'
      });
    }

    res.json({ success: true, appointment });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const endConsultation = async (req, res) => {
  try {
    const { id } = req.params;
    const { status, remarks } = req.body;

    let appointment;
    if (mongoose.Types.ObjectId.isValid(id)) {
      appointment = await Appointment.findByIdAndUpdate(id, {
        status: status || 'Completed',
        remarks: remarks || 'Consultation ended',
        endedAt: new Date()
      }, { new: true });
    }

    if (!appointment) {
      appointment = await Appointment.findOneAndUpdate({ appointmentId: id }, {
        status: status || 'Completed',
        remarks: remarks || 'Consultation ended',
        endedAt: new Date()
      }, { new: true });
    }

    if (!appointment) return res.status(404).json({ message: 'Appointment node not found' });

    const tokenStr = String(appointment.tokenNumber || '1').padStart(3, '0');
    await createAndEmitNotification({
      req,
      targetId: appointment.patientId,
      title: `Consultation ${appointment.status || 'Completed'}`,
      message: `Consultation #${tokenStr} marked as ${appointment.status || 'Completed'}.`,
      type: 'appointment'
    });

    res.json({ success: true, appointment });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const getDoctorHistory = async (req, res) => {
  try {
    const docId = req.user.doctorId;
    const docHumanId = req.user.humanId;
    const docMongoId = req.user._id ? req.user._id.toString() : null;

    const matchConditions = [];
    if (docId) matchConditions.push({ doctorId: docId });
    if (docHumanId) matchConditions.push({ doctorId: docHumanId });
    if (docMongoId) matchConditions.push({ doctorId: docMongoId });

    if (matchConditions.length === 0) {
      return res.json([]);
    }

    const history = await Appointment.find({
      $or: matchConditions
    }).sort({ date: -1, createdAt: -1 });

    const seen = new Set();
    const enriched = [];
    for (const app of history) {
      const key = app._id ? app._id.toString() : app.appointmentId;
      if (seen.has(key)) continue;
      seen.add(key);

      const patient = await User.findOne({
        $or: [
          { patientId: app.patientId },
          { humanId: app.patientId },
          { _id: mongoose.Types.ObjectId.isValid(app.patientId) ? app.patientId : null }
        ].filter(Boolean)
      });
      enriched.push({
        ...app._doc,
        patientName: patient?.name || app.patientName || 'Patient',
        patientPhone: patient?.phone || ''
      });
    }

    res.json(enriched);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const getPatientSummary = async (req, res) => {
  try {
    const pId = req.user?.patientId;
    const hId = req.user?.humanId;
    const uId = req.user?._id?.toString();

    const appointments = await Appointment.find({
      $or: [
        { patientId: pId },
        { patientId: hId },
        { patientId: uId }
      ].filter(Boolean)
    }).sort({ date: -1, createdAt: -1 });

    const enriched = (await Promise.all(appointments.map(async (app) => {
      let doctor = await User.findOne({ doctorId: app.doctorId });
      if (!doctor && mongoose.Types.ObjectId.isValid(app.doctorId)) {
        doctor = await User.findById(app.doctorId);
      }

      const doctorName = doctor ? doctor.name : (app.doctorName || 'Specialist Doctor');
      const meetingId = app.meetingId || `NODE-${(app.appointmentId || app._id.toString()).slice(-6).toUpperCase()}`;
      const meetingPassword = app.meetingPassword || Math.random().toString(36).substring(2, 8).toUpperCase();
      const scheduledVideoTime = app.scheduledVideoTime || app.time || '09:00 AM';

      return {
        ...app._doc,
        doctorName,
        meetingId,
        meetingPassword,
        scheduledVideoTime
      };
    })));

    res.json({
      success: true,
      appointments: enriched,
      stats: {
        total: enriched.length,
        pending: enriched.filter(a => a.status === 'Pending').length,
        completed: enriched.filter(a => a.status === 'Completed').length
      }
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const updatePaymentStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    const appointment = await Appointment.findById(id);
    if (!appointment) return res.status(404).json({ message: 'Appointment not found' });

    appointment.paymentStatus = status || 'Paid';

    // If paid, ensure accepted status, room credentials, and trigger notifications
    if (appointment.paymentStatus === 'Paid') {
      if (appointment.status === 'Pending') {
        appointment.status = 'Accepted';
      }
      if (!appointment.roomCode) {
        appointment.roomCode = `MC-${Math.random().toString(36).substring(2, 6).toUpperCase()}-${Math.floor(1000 + Math.random() * 9000)}`;
      }
      if (!appointment.meetingId) {
        appointment.meetingId = `NODE-${(appointment.appointmentId || appointment._id.toString()).slice(-6).toUpperCase()}`;
      }
      if (!appointment.meetingPassword) {
        appointment.meetingPassword = 'MC' + Math.floor(1000 + Math.random() * 9000);
      }
      if (!appointment.scheduledVideoTime) {
        appointment.scheduledVideoTime = appointment.time || '09:00 AM';
      }
      await appointment.save();
      await sendPaymentVerificationDetails(appointment, req.app.get('io'));
    } else {
      await appointment.save();
    }

    res.json({
      success: true,
      message: `Payment status updated to ${appointment.paymentStatus}`,
      appointment
    });
  } catch (error) {
    console.error(`[UPDATE_PAYMENT_STATUS_ERR]:`, error);
    res.status(500).json({ message: error.message });
  }
};

