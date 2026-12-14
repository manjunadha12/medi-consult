import mongoose from 'mongoose';
import Notification from '../models/Notification.js';
import Conversation from '../models/Conversation.js';
import Message from '../models/Message.js';
import User from '../models/User.js';
import { createAndEmitNotification } from './notificationHelper.js';

export const sendPaymentVerificationDetails = async (appointment, io) => {
  try {
    const patientConditions = [{ patientId: appointment.patientId }];
    if (mongoose.Types.ObjectId.isValid(appointment.patientId)) {
      patientConditions.push({ _id: appointment.patientId });
    }
    const patientUser = await User.findOne({ $or: patientConditions });

    const doctorConditions = [{ doctorId: appointment.doctorId }];
    if (mongoose.Types.ObjectId.isValid(appointment.doctorId)) {
      doctorConditions.push({ _id: appointment.doctorId });
    }
    const doctorUser = await User.findOne({ $or: doctorConditions });

    const doctorName = doctorUser?.name || 'Consultant Specialist';
    const patientName = patientUser?.name || 'Valued Patient';
    const appointmentDateStr = new Date(appointment.date).toLocaleDateString('en-US', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });
    const appointmentTime = appointment.scheduledVideoTime || appointment.time || '09:00 AM';
    const tokenStr = String(appointment.tokenNumber || '1').padStart(3, '0');
    const roomCode = appointment.roomCode || 'MC-LIVE-OP';
    const meetingId = appointment.meetingId || `NODE-${(appointment.appointmentId || appointment._id.toString()).slice(-6).toUpperCase()}`;
    const meetingPassword = appointment.meetingPassword || 'MC7749';

    // 1. Create & Emit System Notification for Patient
    await createAndEmitNotification({
      io,
      targetUser: patientUser,
      targetId: appointment.patientId,
      title: 'Payment Verified & Consultation Scheduled',
      message: `Your payment of ₹${appointment.fee || 300} is verified! Consultation scheduled on ${appointmentDateStr} at ${appointmentTime}. Room Code: ${roomCode}.`,
      type: 'payment_verified'
    });

    // 2. Create In-App Chat Message in Conversation
    if (patientUser && doctorUser) {
      let conversation = await Conversation.findOne({
        'participants.userId': { $all: [patientUser._id, doctorUser._id] }
      });

      if (!conversation) {
        conversation = await Conversation.create({
          participants: [
            { userId: patientUser._id, humanId: patientUser.patientId, role: 'patient', name: patientUser.name, avatar: patientUser.profilePic || '' },
            { userId: doctorUser._id, humanId: doctorUser.doctorId, role: 'doctor', name: doctorUser.name, avatar: doctorUser.profilePic || '' }
          ],
          appointmentId: appointment._id
        });
      }

      const formattedMessage = 
`✅ PAYMENT VERIFIED & CONSULTATION SCHEDULE CONFIRMED

📋 Consultation Schedule Details:
• Protocol Token: #${tokenStr}
• Date: ${appointmentDateStr}
• Time: ${appointmentTime} (IST)
• Mode: ${appointment.consultationType || 'Video'} Consultation
• Room Code: ${roomCode}
• Meeting Node ID: ${meetingId}
• Access Passkey: ${meetingPassword}
• Specialist: Dr. ${doctorName}

Your consultation arena has been officially verified and unlocked. All parameters match your Consultation Details dashboard. Please join on time for your session.`;

      const newMsg = await Message.create({
        conversationId: conversation._id,
        senderId: doctorUser._id,
        text: formattedMessage,
        type: 'instruction',
        metadata: {
          appointmentId: appointment._id
        }
      });

      conversation.lastMessage = {
        text: `Payment Verified • Token #${tokenStr} Scheduled (${appointmentTime})`,
        senderId: doctorUser._id,
        timestamp: new Date()
      };
      await conversation.save();

      // 3. Real-time Socket.IO dispatch
      if (io) {
        io.to(String(patientUser._id)).emit('new-chat-message', newMsg);
        io.to(String(patientUser.patientId)).emit('new-chat-message', newMsg);
        io.to(String(patientUser._id)).emit('appointment-updated', appointment);
        io.to(String(patientUser.patientId)).emit('appointment-updated', appointment);
      }
    }
    console.log(`[PAYMENT_VERIFIED_NOTIFICATION] Sent to ${appointment.patientId} for ${appointment.appointmentId}`);
  } catch (err) {
    console.error(`[PAYMENT_NOTIFICATION_ERR]:`, err.message);
  }
};
