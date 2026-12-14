import express from 'express';
import { protect } from '../middleware/auth.js';
import {
  getPatientNotifications,
  markNotificationRead,
  markAllNotificationsRead,
  deleteNotification,
  clearAllNotifications
} from '../controllers/patientController.js';

const router = express.Router();

// Role-wide notification routes (patient, doctor, admin)
router.get('/', protect, getPatientNotifications);
router.put('/read-all', protect, markAllNotificationsRead);
router.put('/:id/read', protect, markNotificationRead);
router.delete('/clear-all', protect, clearAllNotifications);
router.delete('/:id', protect, deleteNotification);

export default router;
