import mongoose from 'mongoose';

const systemSettingsSchema = new mongoose.Schema({
  // Clinical OP & Token Policy
  maxOPPerDoctor: { type: Number, default: 50 },
  appointmentSlotDuration: { type: Number, default: 15 }, // in minutes
  defaultOpFee: { type: Number, default: 300 },
  specialistOpFee: { type: Number, default: 500 },
  emergencyOpFee: { type: Number, default: 800 },
  autoAdvanceQueue: { type: Boolean, default: true },

  // Financial & Reconciliation Policy
  upiVpa: { type: String, default: 'mediconsult@icici' },
  requirePaymentProof: { type: Boolean, default: true },
  autoDispatchVerificationDetails: { type: Boolean, default: true },

  // Security & Compliance Policy
  singleSessionEnforcement: { type: Boolean, default: true },
  sessionTimeoutMinutes: { type: Number, default: 60 },
  maintenanceMode: { type: Boolean, default: false },
  maintenanceMessage: { type: String, default: 'System undergoing scheduled clinical maintenance. Teleconsultations will resume shortly.' },

  // Neural & AI Engine Controls
  localRuleEngineActive: { type: Boolean, default: true },
  zeroCloudEnforced: { type: Boolean, default: true },

  // Backup Telemetry
  lastBackupTimestamp: { type: Date, default: null }
}, { timestamps: true });

const SystemSettings = mongoose.model('SystemSettings', systemSettingsSchema);
export default SystemSettings;
