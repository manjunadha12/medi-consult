import mongoose from 'mongoose';
import Notification from '../models/Notification.js';
import User from '../models/User.js';

/**
 * Resolve any identifier (_id, patientId, doctorId, adminId, humanId, email)
 * cleanly without causing a Mongoose CastError on _id.
 */
export const resolveUserSafely = async (identifier) => {
  if (!identifier) return null;

  // If already a populated User document-like object with _id
  if (typeof identifier === 'object' && identifier._id) {
    return identifier;
  }

  const idStr = String(identifier).trim();
  if (!idStr) return null;

  const orConditions = [
    { patientId: idStr },
    { doctorId: idStr },
    { adminId: idStr },
    { humanId: idStr },
    { userId: idStr },
    { email: idStr }
  ];

  if (mongoose.Types.ObjectId.isValid(idStr)) {
    orConditions.unshift({ _id: idStr });
  }

  return User.findOne({ $or: orConditions });
};

/**
 * Create a persistent Notification in MongoDB and emit a real-time
 * 'new-notification' Socket.IO event to all personal rooms of the target user.
 */
export const createAndEmitNotification = async ({
  io = null,
  req = null,
  targetUser = null,
  targetId = null,
  title,
  message,
  type = 'system'
}) => {
  try {
    const socketIo = io || req?.app?.get('io') || null;
    const resolvedUser = targetUser || (await resolveUserSafely(targetId));

    const storageUserId = resolvedUser?._id?.toString() || (targetId ? String(targetId) : null);
    if (!storageUserId) return null;

    const notif = await Notification.create({
      userId: storageUserId,
      title,
      message,
      type,
      isRead: false
    });

    if (socketIo) {
      const rooms = [
        resolvedUser?._id?.toString(),
        resolvedUser?.patientId,
        resolvedUser?.doctorId,
        resolvedUser?.adminId,
        resolvedUser?.humanId,
        resolvedUser?.userId,
        targetId ? String(targetId) : null
      ].filter(Boolean);

      const uniqueRooms = [...new Set(rooms)];
      if (uniqueRooms.length > 0) {
        let emitter = socketIo;
        for (const room of uniqueRooms) {
          emitter = emitter.to(String(room));
        }
        emitter.emit('new-notification', notif);
      }
    }

    return notif;
  } catch (err) {
    console.warn('[NOTIF_HELPER_WARN]', err.message);
    return null;
  }
};
