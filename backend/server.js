import express from 'express'; // Node Trigger: 00:15 - Health Progress Engine Active
import dotenv from 'dotenv';
import cors from 'cors';
import helmet from 'helmet';
import mongoSanitize from 'express-mongo-sanitize';
import connectDB from './config/db.js';
import path from 'path';
import dns from 'dns';

try {
  dns.setDefaultResultOrder('ipv4first');
} catch (e) {}
import { fileURLToPath } from 'url';
import { createServer as createHttpServer } from 'http';
import { createServer as createHttpsServer } from 'https';
import fs from 'fs';
import net from 'net';
import { spawn } from 'child_process';
import { Server } from 'socket.io';

import authRoutes from './routes/auth.js';
import aiRoutes from './routes/ai.js';
import reportRoutes from './routes/reports.js';
import doctorRoutes from './routes/doctors.js';
import adminRoutes from './routes/admin.js';
import patientRoutes from './routes/patients.js';
import medicineRoutes from './routes/medicines.js';
import healthRoutes from './routes/healthRoutes.js';
import appointmentRoutes from './routes/appointments.js';
import referralRoutes from './routes/referrals.js';
import chatRoutes from './routes/chat.js';
import diagnosisRoutes from './routes/diagnosis.js';
import notificationRoutes from './routes/notifications.js';
import { standardLimiter } from './middleware/rateLimit.js';
import { ssrfShield } from './middleware/ssrfShield.js';
import { institutionalLogger } from './middleware/institutionalLogger.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// MediConsult Node Initialization
dotenv.config({ path: path.join(__dirname, '.env') });
dotenv.config();
connectDB();

const app = express();
app.disable('x-powered-by'); // Security hardening
app.use(helmet()); // Basic security headers
app.use(helmet.hidePoweredBy());
app.use(helmet.noSniff());
app.use(helmet.xssFilter());
app.use(helmet.referrerPolicy({ policy: 'strict-origin-when-cross-origin' }));

let httpServer;
const sslPath = {
  key: path.join(__dirname, 'key.pem'),
  cert: path.join(__dirname, 'cert.pem')
};

if (fs.existsSync(sslPath.key) && fs.existsSync(sslPath.cert)) {
  try {
    const options = {
      key: fs.readFileSync(sslPath.key),
      cert: fs.readFileSync(sslPath.cert),
      minVersion: 'TLSv1.2' // Hardening against ERR_SSL_VERSION_OR_CIPHER_MISMATCH
    };
    httpServer = createHttpsServer(options, app);
    console.log('[CORE] Secure HTTPS Handshake Protocol Active (TLS 1.2+)');
  } catch (sslErr) {
    console.error(`[CORE] SSL Initialization Failed: ${sslErr.message}. Falling back to HTTP.`);
    httpServer = createHttpServer(app);
  }
} else {
  httpServer = createHttpServer(app);
  console.warn('[CORE] Running on Insecure HTTP Node. Camera/Mic might be blocked on mobile.');
}

const io = new Server(httpServer, {
  allowEIO3: true,
  cors: {
    origin: (origin, callback) => callback(null, true),
    methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    credentials: true
  }
});
app.set('io', io);

const allowedOrigins = [
  'http://localhost:5173',
  'https://localhost:5173',
  'http://127.0.0.1:5173',
  'https://127.0.0.1:5173',
  'http://10.233.229.15:5173',
  'https://10.233.229.15:5173',
  'http://10.233.229.15:5001',
  'http://10.233.229.15:5000',
  'http://172.25.90.214:5173',
  'https://172.25.90.214:5173',
  'http://172.25.90.214:5001',
  'http://172.25.90.214:5000',
  'http://192.168.1.11:5173',
  'https://192.168.1.11:5173',
  'http://192.168.1.11:5001',
  'http://192.168.1.11:5000',
  'http://192.168.1.13:5173',
  'https://192.168.1.13:5173',
  'http://192.168.1.13:5001',
  'http://192.168.1.13:5000',
  'http://172.20.10.7:5173',
  'https://172.20.10.7:5173',
  'http://172.20.10.7:5001',
  'http://172.20.10.7:5000',
  'http://10.100.47.15:5173',
  'https://10.100.47.15:5173',
  'http://10.100.47.15:5001',
  'http://10.100.47.15:5000',
  'http://192.168.1.7:5173',
  'https://192.168.1.7:5173',
  'http://192.168.1.7:5001',
  'http://192.168.1.7:5000',
  'http://192.168.1.3:5173',
  'http://192.168.1.4:5173',
  'https://192.168.1.4:5173',
  'http://192.168.1.4:5001',
  'http://192.168.1.4:5000',
  'http://192.168.1.5:5173',
  'https://192.168.1.5:5173',
  'http://192.168.1.5:5001',
  'http://192.168.1.5:5000',
  'http://192.168.1.9:5173',
  'https://192.168.1.9:5173',
  'http://192.168.1.9:5001',
  'http://192.168.1.9:5000',
  'http://10.92.68.15:5173',
  'https://10.92.68.15:5173',
  'http://10.92.68.15:5001',
  'http://10.92.68.15:5000',
  'http://192.168.1.6:5173',
  'https://192.168.1.6:5173',
  'http://192.168.1.6:5001',
  'http://192.168.1.6:5000',
  'http://10.241.68.15:5173',
  'https://10.241.68.15:5173',
  'http://10.241.68.15:5001',
  'http://10.241.68.15:5000',
  'http://10.84.153.15:5173',
  'https://10.84.153.15:5173',
  'http://10.80.61.15:5173',
  'https://10.80.61.15:5173',
  'http://192.168.1.17:5173',
  'https://192.168.1.17:5173',
  'http://localhost',
  'https://localhost',
  'capacitor://localhost',
  'https://127.0.0.1'
];

app.use(cors({
  origin: function (origin, callback) {
    // 1. Allow mobile apps & requests without origin header (Postman, native webview)
    if (!origin || origin === 'null' || origin === 'localhost' || origin.startsWith('capacitor://') || origin.startsWith('http://localhost') || origin.startsWith('https://localhost')) {
      return callback(null, true);
    }

    // 2. Allow known IP-based origins and public tunnel domains (HTTP and HTTPS)
    const isLocalIP = origin.startsWith('http://10.') || origin.startsWith('https://10.') ||
                      origin.startsWith('http://172.') || origin.startsWith('https://172.') ||
                      origin.startsWith('http://192.168.') || origin.startsWith('https://192.168.') ||
                      origin.startsWith('http://127.0.0.1') || origin.startsWith('https://127.0.0.1') ||
                      origin.includes('ngrok') || origin.includes('loca.lt') || origin.includes('mediconsult') ||
                      origin.includes('trycloudflare.com') || origin.includes('cloudflare');

    if (allowedOrigins.indexOf(origin) !== -1 || isLocalIP) {
      callback(null, true);
    } else {
      console.warn(`[CORS_BLOCK] Origin unauthorized: ${origin}`);
      callback(new Error('Not allowed by CORS'));
    }
  },
  credentials: true
}));
app.use(express.json());
app.use(mongoSanitize()); // Prevent NoSQL Injection
app.use(institutionalLogger); // Audit logging for compliance
app.use(ssrfShield); // Prevent Server-Side Request Forgery
app.use('/api', standardLimiter);

// Heartbeat for Mobile
app.get('/api', (req, res) => res.json({ status: 'online', message: 'MediConsult API Node' }));
app.get('/api/', (req, res) => res.json({ status: 'online', message: 'MediConsult API Node' }));

// Institutional Security Configuration (Helmet)
app.use(helmet.contentSecurityPolicy({
  directives: {
    defaultSrc: ["'self'"],
    scriptSrc: ["'self'", "'unsafe-inline'"],
    connectSrc: ["'self'", "https://api.openrouter.ai"],
    imgSrc: ["'self'", "data:", "https://images.unsplash.com"],
    styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
    fontSrc: ["'self'", "https://fonts.gstatic.com"],
    frameSrc: ["'self'"]
  }
}));

// Log ALL requests
app.use((req, res, next) => {
  console.log(`[${new Date().toLocaleTimeString()}] ${req.method} ${req.url} from ${req.ip}`);
  next();
});

app.use('/uploads', cors(), express.static(path.join(__dirname, 'uploads'), {
  setHeaders: (res) => {
    res.set('Access-Control-Allow-Origin', '*');
    res.set('Access-Control-Allow-Methods', 'GET, HEAD, OPTIONS');
    res.set('Cross-Origin-Resource-Policy', 'cross-origin');
  }
}));

app.use('/books', cors(), express.static(path.join(__dirname, 'books'), {
  setHeaders: (res) => {
    res.set('Access-Control-Allow-Origin', '*');
    res.set('Access-Control-Allow-Methods', 'GET, HEAD, OPTIONS');
    res.set('Cross-Origin-Resource-Policy', 'cross-origin');
  }
}));

// Root Route
app.get('/', (req, res) => {
  res.json({
    message: "MediConsult Neural Backend Operational",
    status: "online",
    protocol: httpServer instanceof createHttpsServer ? "https" : "http",
    port: PORT
  });
});

// Routes
app.use('/api/patients', patientRoutes);
app.use('/api/clinical-diagnosis', diagnosisRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/ai', aiRoutes);
app.use('/api/reports', reportRoutes);
app.use('/api/doctor', doctorRoutes);
app.use('/api/referrals', referralRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/medicines', medicineRoutes);
app.use('/api/health', healthRoutes);
app.use('/api/appointments', appointmentRoutes);
app.use('/api/chat', chatRoutes);
app.use('/api/notifications', notificationRoutes);

// Catch-all 404
app.use('/api/*', (req, res) => {
  console.warn(`[404_DETECTED] Unmatched API request: ${req.method} ${req.originalUrl}`);
  res.status(404).json({ message: `API Endpoint ${req.originalUrl} not found on this node.` });
});

// Socket.IO Logic
io.on("connection", (socket) => {
  console.log(`[SOCKET] Handshake Initialized: ${socket.id}`);

  socket.on("register-user", (userId) => {
    socket.userId = String(userId);
    socket.join(String(userId));
    console.log(`[SOCKET] User registered in personal room: ${userId}`);
  });

  socket.on("join-room", ({ roomCode, userId, userName }) => {
    socket.userId = String(userId);
    socket.userName = userName;
    socket.currentRoom = String(roomCode);

    // 1. Get raw sockets in the room before joining
    const rawSockets = Array.from(io.sockets.adapter.rooms.get(String(roomCode)) || []);

    // 2. Filter out dead/disconnected or duplicate sockets for the same user
    const activeExistingSockets = [];
    rawSockets.forEach(sId => {
      if (sId === socket.id) return;
      const s = io.sockets.sockets.get(sId);
      if (s && s.connected) {
        // If this existing socket belongs to the exact same userId, remove the stale socket from room
        if (s.userId && socket.userId && s.userId === socket.userId) {
          console.log(`[ROOM_SYNC] Removing older duplicate socket ${sId} for user ${userId} from room ${roomCode}`);
          s.leave(String(roomCode));
        } else {
          activeExistingSockets.push(s);
        }
      }
    });

    socket.join(String(roomCode));
    console.log(`[ROOM_SYNC] ${userName} (${userId}, socket: ${socket.id}) joined room: ${roomCode}. Active peers:`, activeExistingSockets.map(s => s.id));

    // Notify other users already in the room about this new user
    socket.to(String(roomCode)).emit("user-joined", { 
      userId, 
      userName, 
      socketId: socket.id 
    });

    // Notify this newly joined user ONLY about currently active/connected peers
    activeExistingSockets.forEach((peerSocket) => {
      console.log(`[ROOM_SYNC] Informing new joiner ${socket.id} about active existing peer ${peerSocket.id} (${peerSocket.userName || 'Peer'})`);
      socket.emit("user-joined", { 
        userId: peerSocket.userId || null, 
        userName: peerSocket.userName || "Peer", 
        socketId: peerSocket.id 
      });
    });
  });

  socket.on("chat-message", (data) => {
    const { receiverId } = data;
    io.to(receiverId).emit("new-chat-message", data);
  });

  socket.on("typing", ({ conversationId, senderId, receiverId, isTyping }) => {
    io.to(receiverId).emit("user-typing", { conversationId, senderId, isTyping });
  });

  socket.on("message-read", ({ conversationId, senderId, receiverId }) => {
    io.to(receiverId).emit("messages-seen", { conversationId, senderId });
  });

  socket.on("call-user", ({ userToCall, signalData, from, name, conversationId, callType, isP2P }) => {
    console.log(`[CALL_SIGNAL] ${name || from} (${socket.id}) calling user/room: ${userToCall} (${callType || 'video'}, signal: ${signalData ? 'offer' : 'ping'})`);
    io.to(String(userToCall)).emit("call-made", {
      signal: signalData,
      from,
      fromSocketId: socket.id,
      name,
      conversationId,
      callType,
      isP2P
    });
  });

  socket.on("make-answer", ({ to, signal }) => {
    console.log(`[CALL_SIGNAL] Socket ${socket.id} answering call to ${to}`);
    io.to(String(to)).emit("call-accepted", { signal, fromSocketId: socket.id });
  });

  socket.on("ice-candidate", ({ to, candidate }) => {
    io.to(String(to)).emit("ice-candidate", { candidate, fromSocketId: socket.id });
  });

  socket.on("decline-call", ({ to, roomCode }) => {
    console.log(`[CALL_SIGNAL] Socket ${socket.id} declined call to ${to} / room ${roomCode}`);
    if (to) socket.to(String(to)).emit("call-declined");
    if (roomCode) socket.to(String(roomCode)).emit("call-declined");
  });

  socket.on("end-call", ({ to, roomCode, conversationId }) => {
    console.log(`[CALL_SIGNAL] Socket ${socket.id} ended call (to: ${to}, room: ${roomCode || conversationId})`);
    if (to) socket.to(String(to)).emit("peer-ended-call");
    const room = roomCode || conversationId;
    if (room) {
      socket.to(String(room)).emit("peer-ended-call");
      socket.leave(String(room));
    }
  });

  socket.on("leave-room", ({ roomCode }) => {
    const room = roomCode || socket.currentRoom;
    if (room) {
      console.log(`[ROOM_SYNC] Socket ${socket.id} explicitly left room ${room}`);
      socket.leave(String(room));
      socket.to(String(room)).emit("user-left", { socketId: socket.id, userId: socket.userId });
      socket.currentRoom = null;
    }
  });

  socket.on("disconnect", (reason) => {
    console.log(`[SOCKET] User disconnected: ${socket.id} (reason: ${reason})`);
    if (socket.currentRoom) {
      socket.to(String(socket.currentRoom)).emit("user-left", { socketId: socket.id, userId: socket.userId });
    }
  });
});



app.use((err, req, res, next) => {
  console.error(`[CRITICAL_FAIL] ${err.message}`);
  res.status(err.status || 500).json({
    message: "Internal Neural Node Failure",
    status: "error"
  });
});

const PORT = process.env.PORT || 5000;
const HTTP_PORT = 5001;

httpServer.on('error', (err) => {
  if (err.code === 'EADDRINUSE') {
    console.warn(`[CORE_WARN] Port ${PORT} (HTTPS) is already in use. Continuing on Dev Port ${HTTP_PORT}.`);
  } else {
    console.error(`[CORE_ERROR] HTTPS Server error: ${err.message}`);
  }
});

httpServer.listen(PORT, '0.0.0.0', () => {
  console.log(`[CORE] Secure Node: https://0.0.0.0:${PORT}`);
});

const devApp = express();
devApp.use(cors({
  origin: (origin, callback) => callback(null, true),
  credentials: true
}));
devApp.use(express.json());
devApp.use('/', app);

const devServer = createHttpServer(devApp);
io.attach(devServer);

devServer.on('error', (err) => {
  if (err.code === 'EADDRINUSE') {
    console.error(`\n[PORT_CONFLICT] Port ${HTTP_PORT} is already occupied by another running instance.`);
    console.error(`Kill the existing process with:\n  Stop-Process -Id (Get-NetTCPConnection -LocalPort 5001).OwningProcess -Force\n`);
    process.exit(1);
  } else {
    console.error(`[CORE_ERROR] HTTP Dev Server error: ${err.message}`);
  }
});

devServer.listen(HTTP_PORT, '0.0.0.0', () => {
  console.log(`[CORE] Dev Node: http://0.0.0.0:${HTTP_PORT}`);
  startPythonMLService();
});

let mlProcess = null;

function checkPortInUse(port, host = '127.0.0.1') {
  return new Promise((resolve) => {
    const socket = new net.Socket();
    socket.setTimeout(800);
    socket.once('connect', () => {
      socket.destroy();
      resolve(true);
    });
    socket.once('timeout', () => {
      socket.destroy();
      resolve(false);
    });
    socket.once('error', () => {
      resolve(false);
    });
    socket.connect(port, host);
  });
}

async function startPythonMLService() {
  const pyScript = path.join(__dirname, 'ml_inference_api.py');
  if (!fs.existsSync(pyScript)) {
    console.warn('[ML_SERVICE] ml_inference_api.py not found, skipping Python ML daemon.');
    return;
  }

  // Check if Python ML Service is already running on port 5050
  const isPortActive = await checkPortInUse(5050);
  if (isPortActive) {
    console.log('[ML_SERVICE] Python ML Microservice is already active on http://127.0.0.1:5050');
    return;
  }

  try {
    console.log('[ML_SERVICE] Initializing Python ML Inference Microservice (Port 5050)...');
    mlProcess = spawn('python', ['-u', 'ml_inference_api.py'], {
      cwd: __dirname,
      stdio: ['ignore', 'pipe', 'pipe'],
      shell: true
    });

    mlProcess.stdout.on('data', (data) => {
      const msg = data.toString().trim();
      if (msg) console.log(`[PYTHON_ML] ${msg}`);
    });

    mlProcess.stderr.on('data', (data) => {
      const msg = data.toString().trim();
      if (msg && !msg.includes('DeprecationWarning')) {
        console.warn(`[PYTHON_ML_LOG] ${msg}`);
      }
    });

    mlProcess.on('close', (code) => {
      console.log(`[ML_SERVICE] Python ML Microservice stopped (exit code: ${code})`);
      mlProcess = null;
    });

    mlProcess.on('error', (err) => {
      console.warn(`[ML_SERVICE_ERR] Failed to spawn Python ML process: ${err.message}`);
    });
  } catch (err) {
    console.warn(`[ML_SERVICE_ERR] Unable to auto-start Python service: ${err.message}`);
  }
}

// Clean shutdown handler for Python child process
const cleanExit = () => {
  if (mlProcess) {
    try {
      console.log('[ML_SERVICE] Terminating Python ML process...');
      mlProcess.kill('SIGTERM');
    } catch (_) {}
  }
  process.exit(0);
};

process.on('SIGINT', cleanExit);
process.on('SIGTERM', cleanExit);
process.on('exit', () => {
  if (mlProcess) {
    try { mlProcess.kill('SIGTERM'); } catch (_) {}
  }
});
