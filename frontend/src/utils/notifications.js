import { LocalNotifications } from '@capacitor/local-notifications';
import { isMobileApp } from './mobileActions';

let alertsChannelReady = false;

const hashToNotifId = (keyStr) => {
  const str = String(keyStr || Date.now());
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = ((hash << 5) - hash) + str.charCodeAt(i);
    hash |= 0;
  }
  return (Math.abs(hash) % 2000000000) + 1000;
};

const hasShownNativeNotif = (idKey) => {
  if (!idKey || typeof localStorage === 'undefined') return false;
  try {
    const raw = localStorage.getItem('shown_native_notif_ids');
    const list = raw ? JSON.parse(raw) : [];
    return Array.isArray(list) && list.includes(String(idKey));
  } catch (_) {
    return false;
  }
};

const markNativeNotifShown = (idKey) => {
  if (!idKey || typeof localStorage === 'undefined') return;
  try {
    const raw = localStorage.getItem('shown_native_notif_ids');
    const list = raw ? JSON.parse(raw) : [];
    const next = [String(idKey), ...(Array.isArray(list) ? list.filter(x => x !== String(idKey)) : [])].slice(0, 80);
    localStorage.setItem('shown_native_notif_ids', JSON.stringify(next));
  } catch (_) {}
};

export const ensureGeneralNotificationChannel = async () => {
  if (!isMobileApp()) return false;
  try {
    const status = await LocalNotifications.checkPermissions();
    if (status.display !== 'granted') {
      const req = await LocalNotifications.requestPermissions();
      if (req.display !== 'granted') return false;
    }

    if (!alertsChannelReady) {
      await LocalNotifications.createChannel({
        id: 'mediconsult_alerts_channel',
        name: 'Medi Consult Alerts',
        description: 'Real-time notifications for appointments, prescriptions, messages, and reports',
        importance: 5, // Max / Heads-up notification
        visibility: 1, // Show on lock screen
        vibration: true
      });
      alertsChannelReady = true;
    }
    return true;
  } catch (err) {
    console.warn('[MOBILE_NOTIF_CHANNEL_WARN]', err);
    return false;
  }
};

export const showMobileSystemNotification = async (notif) => {
  if (!notif) return false;
  const uniqueKey = String(notif._id || notif.id || `${notif.title || ''}-${notif.createdAt || Date.now()}`);
  if (hasShownNativeNotif(uniqueKey)) return false;

  const title = notif.title || 'Medi Consult Notification';
  const body = notif.message || notif.text || 'You have a new clinical update.';

  markNativeNotifShown(uniqueKey);

  if (isMobileApp()) {
    try {
      const granted = await ensureGeneralNotificationChannel();
      if (!granted) return false;

      const numericId = hashToNotifId(uniqueKey);
      await LocalNotifications.schedule({
        notifications: [
          {
            id: numericId,
            title,
            body,
            channelId: 'mediconsult_alerts_channel',
            schedule: { at: new Date(Date.now() + 150) },
            extra: {
              notificationData: {
                _id: notif._id,
                type: notif.type,
                title: notif.title
              }
            }
          }
        ]
      });
      return true;
    } catch (err) {
      console.warn('[MOBILE_NOTIF_SHOW_WARN]', err);
      return false;
    }
  }

  // Web browser desktop notification fallback when permission is granted and page is backgrounded
  try {
    if (
      typeof window !== 'undefined' &&
      'Notification' in window &&
      window.Notification.permission === 'granted' &&
      document.hidden
    ) {
      new window.Notification(title, { body });
      return true;
    }
  } catch (_) {}

  return false;
};

export const requestNotificationPermission = async () => {
  try {
    const status = await LocalNotifications.checkPermissions();
    if (status.display !== 'granted') {
      await LocalNotifications.requestPermissions();
    }

    // High Importance Notification Channel for Alarms (Sound + Vibration + Heads-Up)
    await LocalNotifications.createChannel({
      id: 'medicine_alarms_channel',
      name: 'Medicine Reminders & Alarms',
      description: 'Loud sound and vibration alerts for scheduled medicine reminders',
      importance: 5, // Importance High/Max for heads-up alert + sound + vibration
      visibility: 1, // Show on Lock Screen
      vibration: true,
      sound: 'ringtone'
    });

    await ensureGeneralNotificationChannel();
  } catch (err) {
    console.warn("[NOTIF_PERM_ERR]", err);
  }
};

export const scheduleMedicineAlarm = async (medicine) => {
  try {
    if (!medicine || !medicine.time) return false;
    const [hours, minutes] = medicine.time.split(':').map(Number);

    const now = new Date();
    const targetDate = new Date();
    targetDate.setHours(hours, minutes, 0, 0);

    // If scheduled time for today has passed, set target date to tomorrow
    if (targetDate.getTime() <= now.getTime()) {
      targetDate.setDate(targetDate.getDate() + 1);
    }

    const notificationId = Math.abs(medicine.name.split('').reduce((a,b) => (((a << 5) - a) + b.charCodeAt(0)) | 0, 0)) % 1000000;

    await requestNotificationPermission();

    await LocalNotifications.schedule({
      notifications: [
        {
          title: `💊 Medicine Reminder: ${medicine.name}`,
          body: `Time to take your ${medicine.dosage} (${medicine.food})`,
          id: notificationId,
          channelId: 'medicine_alarms_channel',
          sound: 'ringtone',
          schedule: {
            at: targetDate,
            repeats: true,
            allowWhileIdle: true
          },
          extra: {
            medicineId: medicine._id
          }
        }
      ]
    });
    console.log(`[ALARM_SCHEDULED] ${medicine.name} at ${targetDate.toLocaleString()}`);
    return true;
  } catch (err) {
    console.error('Notification Error:', err);
    return false;
  }
};

export const cancelMedicineAlarm = async (medicineName) => {
  try {
    const notificationId = Math.abs(medicineName.split('').reduce((a,b) => (((a << 5) - a) + b.charCodeAt(0)) | 0, 0)) % 1000000;
    await LocalNotifications.cancel({
      notifications: [{ id: notificationId }]
    });
    console.log(`Alarm canceled for ${medicineName}`);
  } catch (err) {
    console.error('Cancel Notification Error:', err);
  }
};
