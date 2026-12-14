import User from '../models/User.js';
import PatientProfile from '../models/PatientProfile.js';
import DoctorProfile from '../models/DoctorProfile.js';

/**
 * Returns the next collision-proof sequential ID for patients, doctors, or admins.
 * Examines all existing IDs across both User and Profile collections, finding the true maximum.
 * 
 * E.g., 'patient' -> PAT1001, PAT1002, ...
 *       'doctor'  -> DOC1001, DOC1002, ...
 *       'admin'   -> ADM1001, ADM1002, ...
 */
export const getNextSequentialId = async (role) => {
  let prefix = 'PAT';
  let modelField = 'patientId';
  let profileModel = PatientProfile;

  if (role === 'doctor') {
    prefix = 'DOC';
    modelField = 'doctorId';
    profileModel = DoctorProfile;
  } else if (role === 'admin') {
    prefix = 'ADM';
    modelField = 'adminId';
    profileModel = null;
  }

  const regex = new RegExp(`^${prefix}(\\d+)$`, 'i');

  // Query existing values
  const [users, profiles] = await Promise.all([
    User.find({ [modelField]: { $exists: true, $ne: null } }, { [modelField]: 1 }).lean(),
    profileModel ? profileModel.find({ [modelField]: { $exists: true, $ne: null } }, { [modelField]: 1 }).lean() : Promise.resolve([])
  ]);

  const numbers = [1000]; // Base floor is 1000 -> next will be 1001

  for (const u of users) {
    const val = u[modelField];
    if (typeof val === 'string') {
      const match = val.match(regex);
      if (match && match[1]) {
        const num = parseInt(match[1], 10);
        if (!isNaN(num)) numbers.push(num);
      }
    }
  }

  for (const p of profiles) {
    const val = p[modelField];
    if (typeof val === 'string') {
      const match = val.match(regex);
      if (match && match[1]) {
        const num = parseInt(match[1], 10);
        if (!isNaN(num)) numbers.push(num);
      }
    }
  }

  const maxId = Math.max(...numbers);
  return `${prefix}${maxId + 1}`;
};

export default getNextSequentialId;

