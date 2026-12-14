import express from 'express';
const router = express.Router();
import {
  getPatientProfile,
  updatePatientProfile,
  getPatientPrescriptions,
  deletePrescription,
  addDoctorReview,
  getPatientReviews,
  deletePatientReview,
  raiseComplaint,
  getPatientComplaints,
  getPatientNotifications,
  markNotificationRead,
  markAllNotificationsRead,
  deleteNotification,
  clearAllNotifications
} from '../controllers/patientController.js';
import { protect } from '../middleware/auth.js';
import upload from '../middleware/upload.js';

router.get('/profile/:userId', protect, getPatientProfile);
router.put('/profile/:userId', protect, updatePatientProfile);
router.get('/prescriptions', protect, getPatientPrescriptions);
router.delete('/prescription/:id', protect, deletePrescription);
router.post('/review', protect, addDoctorReview);
router.get('/reviews', protect, getPatientReviews);
router.delete('/review/:id', protect, deletePatientReview);
router.post('/raise-complaint', protect, raiseComplaint);
router.get('/complaints', protect, getPatientComplaints);
// Notifications
router.get('/notifications', protect, getPatientNotifications);
router.put('/notifications/read-all', protect, markAllNotificationsRead);
router.put('/notifications/:id/read', protect, markNotificationRead);
router.delete('/notifications/clear-all', protect, clearAllNotifications);
router.delete('/notifications/:id', protect, deleteNotification);


router.get('/node-ping', (req, res) => res.json({ message: "Patient node active" }));

// Avatar Upload
router.post('/upload-avatar', protect, upload.single('avatar'), (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ message: 'No file uploaded' });

    // Support nested folders in URL response
    const relativeUrl = req.file.path.replace(/\\/g, '/').split('/uploads/')[1];
    console.log(`[AVATAR] File received: ${relativeUrl}`);
    res.json({ url: `/uploads/${relativeUrl}` });
  } catch (err) {
    console.error("[AVATAR_ROUTE_ERR]", err);
    res.status(500).json({ message: "Internal server error during upload" });
  }
});

export default router;
