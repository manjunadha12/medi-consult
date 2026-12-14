import mongoose from 'mongoose';

const sessionTransferSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true
  },
  transferToken: {
    type: String,
    required: true,
    unique: true,
    index: true
  },
  hashedOtp: {
    type: String,
    required: true
  },
  attempts: {
    type: Number,
    default: 0
  },
  maxAttempts: {
    type: Number,
    default: 5
  },
  lastOtpSentAt: {
    type: Date,
    default: Date.now
  },
  expiresAt: {
    type: Date,
    required: true,
    index: { expires: 0 } // MongoDB TTL index to automatically clean up expired transfer tokens
  },
  isUsed: {
    type: Boolean,
    default: false
  },
  existingDevice: {
    type: Object,
    default: null
  },
  targetDevice: {
    type: Object,
    default: null
  }
}, {
  timestamps: true
});

const SessionTransfer = mongoose.model('SessionTransfer', sessionTransferSchema);
export default SessionTransfer;

