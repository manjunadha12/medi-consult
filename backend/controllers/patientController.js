import Notification from '../models/Notification.js';
import mongoose from 'mongoose';
import User from '../models/User.js';
import PatientProfile from '../models/PatientProfile.js';
import Prescription from '../models/Prescription.js';
import DoctorReview from '../models/DoctorReview.js';
import Appointment from '../models/Appointment.js';
import Complaint from '../models/Complaint.js';
import { resolveUserSafely, createAndEmitNotification } from '../utils/notificationHelper.js';

export const getPatientProfile = async (req, res) => {
  try {
    const { userId } = req.params;
    console.log(`[PROFILE_NODE] Sync Request for ID: ${userId} (Requested by: ${req.user?.name})`);

    if (!userId || userId === 'undefined') {
       return res.status(400).json({ message: 'Invalid identity node parameter' });
    }

    const isOwner = req.user.patientId === userId || req.user._id?.toString() === userId;
    if (!isOwner && req.user.role !== 'admin' && req.user.role !== 'doctor') {
      return res.status(403).json({ message: 'Access denied: insufficient privileges' });
    }

    const user = await User.findOne({
      $or: [
        { patientId: userId },
        ...(mongoose.Types.ObjectId.isValid(userId) ? [{ _id: userId }] : [])
      ]
    });

    if (!user) {
      console.log(`[PROFILE] Error: User node not found for ${userId}`);
      return res.status(404).json({ message: 'User not found' });
    }

    const profile = await PatientProfile.findOne({ userId: user._id }).lean();
    console.log(`[PROFILE] Success: Profile synchronized for ${user.name}`);

    res.json({
      ...(profile || {}),
      name: user.name || '',
      email: user.email || '',
      phone: user.phone || '',
      patientId: user.patientId,
      profilePicture: user.profilePicture || '',
      dob: profile?.dob || user.dob || '',
      age: profile?.age ?? '',
      gender: profile?.gender || '',
      bloodGroup: profile?.bloodGroup || user.bloodGroup || '',
      address: profile?.address || user.address || '',
      guardianName: profile?.guardianName || user.guardianName || profile?.emergencyContact?.name || '',
      guardianPhone: profile?.guardianPhone || user.guardianPhone || profile?.emergencyContact?.phone || '',
      profession: profile?.profession || user.profession || '',
      aadhaarNumber: profile?.aadhaarNumber || user.aadhaarNumber || '',
      allergies: profile?.allergies || [],
      medicalHistory: profile?.medicalHistory || []
    });
  } catch (error) {
    console.error(`[PROFILE] Server Error: ${error.message}`);
    res.status(500).json({ message: error.message });
  }
};

export const updatePatientProfile = async (req, res) => {
  try {
    const { userId } = req.params;
    const {
      name, phone, dob, age, gender, bloodGroup, address,
      guardianName, guardianPhone, profession, aadhaarNumber,
      allergies, medicalHistory, profilePicture
    } = req.body;

    const isOwner = req.user.patientId === userId || req.user._id?.toString() === userId;
    if (!isOwner && req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Access denied: you can only update your own profile' });
    }

    // Auto-calculate age from DOB if provided
    let computedAge = age !== '' && age !== undefined && age !== null ? Number(age) : undefined;
    if (dob) {
      const dobDate = new Date(dob);
      if (!isNaN(dobDate.getTime())) {
        const today = new Date();
        let years = today.getFullYear() - dobDate.getFullYear();
        const m = today.getMonth() - dobDate.getMonth();
        if (m < 0 || (m === 0 && today.getDate() < dobDate.getDate())) {
          years--;
        }
        if (years >= 0) computedAge = years;
      }
    }

    const userUpdateFields = {};
    if (name !== undefined) userUpdateFields.name = name;
    if (phone !== undefined) userUpdateFields.phone = phone;
    if (dob !== undefined) userUpdateFields.dob = dob;
    if (bloodGroup !== undefined) userUpdateFields.bloodGroup = bloodGroup;
    if (address !== undefined) userUpdateFields.address = address;
    if (guardianName !== undefined) userUpdateFields.guardianName = guardianName;
    if (guardianPhone !== undefined) userUpdateFields.guardianPhone = guardianPhone;
    if (profession !== undefined) userUpdateFields.profession = profession;
    if (aadhaarNumber !== undefined) userUpdateFields.aadhaarNumber = aadhaarNumber;
    if (profilePicture) userUpdateFields.profilePicture = profilePicture;

    const userQuery = {
      $or: [
        { patientId: userId },
        ...(mongoose.Types.ObjectId.isValid(userId) ? [{ _id: userId }] : [])
      ]
    };

    const user = await User.findOneAndUpdate(userQuery, userUpdateFields, { new: true });
    if (!user) {
      return res.status(404).json({ message: 'User node not found' });
    }

    const profileUpdateFields = {
      patientId: user.patientId,
      ...(dob !== undefined ? { dob } : {}),
      ...(computedAge !== undefined && !isNaN(computedAge) ? { age: computedAge } : {}),
      ...(gender !== undefined ? { gender } : {}),
      ...(bloodGroup !== undefined ? { bloodGroup } : {}),
      ...(address !== undefined ? { address } : {}),
      ...(guardianName !== undefined ? { guardianName } : {}),
      ...(guardianPhone !== undefined ? { guardianPhone } : {}),
      ...(profession !== undefined ? { profession } : {}),
      ...(aadhaarNumber !== undefined ? { aadhaarNumber } : {}),
      ...(allergies !== undefined ? { allergies } : {}),
      ...(medicalHistory !== undefined ? { medicalHistory } : {}),
      ...(guardianName !== undefined || guardianPhone !== undefined ? {
        emergencyContact: {
          name: guardianName || user.guardianName || '',
          phone: guardianPhone || user.guardianPhone || '',
          relation: 'Guardian'
        }
      } : {})
    };

    const updatedProfile = await PatientProfile.findOneAndUpdate(
      { userId: user._id },
      profileUpdateFields,
      { upsert: true, new: true }
    ).lean();

    res.json({
      success: true,
      message: 'Profile updated successfully',
      profile: {
        ...(updatedProfile || {}),
        name: user.name || '',
        email: user.email || '',
        phone: user.phone || '',
        patientId: user.patientId,
        profilePicture: user.profilePicture || '',
        dob: updatedProfile?.dob || user.dob || '',
        age: updatedProfile?.age ?? '',
        gender: updatedProfile?.gender || '',
        bloodGroup: updatedProfile?.bloodGroup || user.bloodGroup || '',
        address: updatedProfile?.address || user.address || '',
        guardianName: updatedProfile?.guardianName || user.guardianName || '',
        guardianPhone: updatedProfile?.guardianPhone || user.guardianPhone || '',
        profession: updatedProfile?.profession || user.profession || '',
        aadhaarNumber: updatedProfile?.aadhaarNumber || user.aadhaarNumber || '',
        allergies: updatedProfile?.allergies || [],
        medicalHistory: updatedProfile?.medicalHistory || []
      }
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const getPatientPrescriptions = async (req, res) => {
  try {
    const searchIds = [
      req.user.patientId,
      req.user.userId,
      req.user._id?.toString()
    ].filter(Boolean);

    if (searchIds.length === 0) {
      return res.status(400).json({ message: 'User is not registered as a patient.' });
    }
    const prescriptions = await Prescription.find({ patientId: { $in: searchIds } }).sort({ createdAt: -1 });
    res.json(prescriptions);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const deletePrescription = async (req, res) => {
  try {
    const prescription = await Prescription.findById(req.params.id);
    if (!prescription) {
      return res.status(404).json({ message: 'Prescription not found' });
    }
    // Check if patient owns this prescription
    if (prescription.patientId !== req.user.patientId && req.user.role !== 'admin') {
      return res.status(401).json({ message: 'Not authorized to delete this record' });
    }
    await Prescription.findByIdAndDelete(req.params.id);
    res.json({ success: true, message: 'Prescription removed from archive' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const addDoctorReview = async (req, res) => {
  try {
    const { doctorId, appointmentId, rating, comment } = req.body;
    const patientId = req.user.patientId || req.user._id?.toString();

    if (!patientId) {
      return res.status(400).json({ message: 'Patient identity not synchronized.' });
    }

    const reviewId = `REV-${Date.now()}`;

    // Resolve doctor cleanly whether doctorId is DOCxxxx or Mongo _id
    const doctor = await resolveUserSafely(doctorId);
    const resolvedDoctorId = doctor?.doctorId || String(doctorId);

    const review = await DoctorReview.create({
      reviewId,
      patientId,
      patientName: req.user.name,
      doctorId: resolvedDoctorId,
      doctorName: doctor?.name || 'Specialist Node',
      appointmentId,
      rating: Number(rating) || 5,
      reviewComment: comment,
      status: 'Published' // Auto-publish
    });

    if (doctor || resolvedDoctorId) {
      await createAndEmitNotification({
        req,
        targetUser: doctor,
        targetId: resolvedDoctorId,
        title: 'New Patient Review',
        message: `${req.user.name || 'A patient'} rated you ${review.rating}/5: "${String(comment || '').slice(0, 80)}"`,
        type: 'system'
      });
    }

    res.status(201).json({ success: true, message: 'Review successfully submitted to clinical registry.', review });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const getPatientReviews = async (req, res) => {
  try {
    const ids = [req.user.patientId, req.user.humanId, req.user._id?.toString()].filter(Boolean).map(String);
    const reviews = await DoctorReview.find({ patientId: { $in: ids } }).sort({ createdAt: -1 });
    res.json({ success: true, reviews });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const deletePatientReview = async (req, res) => {
  try {
    const { id } = req.params;
    const ids = [req.user.patientId, req.user.humanId, req.user._id?.toString()].filter(Boolean).map(String);
    const query = mongoose.Types.ObjectId.isValid(id)
      ? { _id: id, patientId: { $in: ids } }
      : { reviewId: id, patientId: { $in: ids } };
    const deleted = await DoctorReview.findOneAndDelete(query);
    if (!deleted) {
      return res.status(404).json({ message: 'Review record not found' });
    }
    res.json({ success: true, message: 'Review removed from registry' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const raiseComplaint = async (req, res) => {
  try {
    const { appointmentId, doctorId, doctorName, patientId, category, description, urgency } = req.body;
    
    const pId = patientId || req.user?.patientId || req.user?._id;
    const pName = req.user?.name || 'Patient';

    let dName = doctorName;
    if (!dName && doctorId) {
      const docUser = await User.findOne({ $or: [{ doctorId }, { _id: doctorId }] });
      if (docUser) dName = docUser.name;
    }

    const complaint = new Complaint({
      appointmentId: appointmentId || '',
      patientId: pId,
      patientName: pName,
      doctorId: doctorId || '',
      doctorName: dName || 'Assigned Specialist',
      category: category || 'Billing / Payment Issue',
      description,
      urgency: urgency || 'Normal',
      status: 'Pending Review'
    });

    await complaint.save();
    console.log(`[COMPLAINT_PERSISTED] Complaint ${complaint.complaintId} created by ${pName} for Appt=${appointmentId}`);

    res.status(201).json({
      success: true,
      message: "Complaint registered with Governance Registry.",
      complaint
    });
  } catch (error) {
    console.error('[RAISE_COMPLAINT_ERROR]:', error);
    res.status(500).json({ message: error.message });
  }
};

export const getPatientComplaints = async (req, res) => {
  try {
    const pId = req.user?.patientId || req.user?._id;
    const query = { patientId: pId };
    
    if (req.query.appointmentId) {
      query.appointmentId = req.query.appointmentId;
    }

    const complaints = await Complaint.find(query).sort({ createdAt: -1 });
    res.json({ success: true, complaints });
  } catch (error) {
    console.error('[GET_PATIENT_COMPLAINTS_ERR]:', error);
    res.status(500).json({ message: error.message });
  }
};

const getUserNotificationIds = (user) => {
  if (!user) return [];
  return [...new Set([
    user.patientId,
    user.doctorId,
    user.adminId,
    user.humanId,
    user.userId,
    user._id?.toString()
  ].filter(Boolean).map(String))];
};

// [NOTIFICATION SYSTEM APIS FOR ALL ROLES]
export const getPatientNotifications = async (req, res) => {
  try {
    const ids = getUserNotificationIds(req.user);
    const notifications = await Notification.find({ userId: { $in: ids } }).sort({ createdAt: -1 }).limit(100);
    res.json(notifications);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const markNotificationRead = async (req, res) => {
  try {
    const { id } = req.params;
    const ids = getUserNotificationIds(req.user);
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: 'Invalid notification ID' });
    }
    const notif = await Notification.findOneAndUpdate(
      { _id: id, userId: { $in: ids } },
      { isRead: true },
      { new: true }
    );
    res.json({ success: true, notification: notif });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const markAllNotificationsRead = async (req, res) => {
  try {
    const ids = getUserNotificationIds(req.user);
    await Notification.updateMany({ userId: { $in: ids } }, { isRead: true });
    res.json({ success: true, message: 'All notifications marked as read' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const deleteNotification = async (req, res) => {
  try {
    const { id } = req.params;
    const ids = getUserNotificationIds(req.user);
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: 'Invalid notification ID' });
    }
    await Notification.findOneAndDelete({ _id: id, userId: { $in: ids } });
    res.json({ success: true, message: 'Notification deleted' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const clearAllNotifications = async (req, res) => {
  try {
    const ids = getUserNotificationIds(req.user);
    await Notification.deleteMany({ userId: { $in: ids } });
    res.json({ success: true, message: 'All notifications cleared' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};
