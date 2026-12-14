import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import {
  Home, Activity, Pill, MessageSquare, MessageCircle,
  FileText, Video, User as UserIcon, Calculator,
  Clock, Shield, Users, Stethoscope, Ticket, CreditCard, Layout, Clipboard,
  X, Settings, Brain, FileUp, Monitor, History as HistoryIcon, Search as SearchIcon,
  ShieldCheck, Star, Calendar, LayoutGrid, QrCode
} from 'lucide-react';
import useStore from '../../store/useStore';
import api from '../../utils/api';
import { motion, AnimatePresence, useMotionValue, useSpring, useTransform } from 'framer-motion';

const DOCK_TINTS = {
  blue: {
    idle: 'bg-blue-500/15 border-blue-400/15 text-blue-300/80 hover:bg-blue-500/35 hover:border-blue-400/60 hover:text-white',
    active: 'bg-gradient-to-b from-blue-500/55 to-blue-700/70 border-blue-400/85 text-white shadow-[0_0_20px_rgba(59,130,246,0.45)]'
  },
  emerald: {
    idle: 'bg-emerald-500/15 border-emerald-400/15 text-emerald-300/80 hover:bg-emerald-500/35 hover:border-emerald-400/60 hover:text-white',
    active: 'bg-gradient-to-b from-emerald-500/55 to-emerald-700/70 border-emerald-400/85 text-white shadow-[0_0_20px_rgba(16,185,129,0.45)]'
  },
  teal: {
    idle: 'bg-teal-500/15 border-teal-400/15 text-teal-300/80 hover:bg-teal-500/35 hover:border-teal-400/60 hover:text-white',
    active: 'bg-gradient-to-b from-teal-500/55 to-teal-700/70 border-teal-400/85 text-white shadow-[0_0_20px_rgba(20,184,166,0.45)]'
  },
  purple: {
    idle: 'bg-purple-500/15 border-purple-400/15 text-purple-300/80 hover:bg-purple-500/35 hover:border-purple-400/60 hover:text-white',
    active: 'bg-gradient-to-b from-purple-500/55 to-purple-700/70 border-purple-400/85 text-white shadow-[0_0_20px_rgba(168,85,247,0.45)]'
  },
  indigo: {
    idle: 'bg-indigo-500/15 border-indigo-400/15 text-indigo-300/80 hover:bg-indigo-500/35 hover:border-indigo-400/60 hover:text-white',
    active: 'bg-gradient-to-b from-indigo-500/55 to-indigo-700/70 border-indigo-400/85 text-white shadow-[0_0_20px_rgba(99,102,241,0.45)]'
  },
  cyan: {
    idle: 'bg-cyan-500/15 border-cyan-400/15 text-cyan-300/80 hover:bg-cyan-500/35 hover:border-cyan-400/60 hover:text-white',
    active: 'bg-gradient-to-b from-cyan-500/55 to-cyan-700/70 border-cyan-400/85 text-white shadow-[0_0_20px_rgba(6,182,212,0.45)]'
  },
  amber: {
    idle: 'bg-amber-500/15 border-amber-400/15 text-amber-300/80 hover:bg-amber-500/35 hover:border-amber-300/60 hover:text-white',
    active: 'bg-gradient-to-b from-amber-500/55 to-amber-700/70 border-amber-300/85 text-white shadow-[0_0_20px_rgba(245,158,11,0.45)]'
  },
  rose: {
    idle: 'bg-rose-500/15 border-rose-400/15 text-rose-300/80 hover:bg-rose-500/35 hover:border-rose-400/60 hover:text-white',
    active: 'bg-gradient-to-b from-rose-500/55 to-rose-700/70 border-rose-400/85 text-white shadow-[0_0_20px_rgba(244,63,94,0.45)]'
  },
  sky: {
    idle: 'bg-sky-500/15 border-sky-400/15 text-sky-300/80 hover:bg-sky-500/35 hover:border-sky-400/60 hover:text-white',
    active: 'bg-gradient-to-b from-sky-500/55 to-sky-700/70 border-sky-400/85 text-white shadow-[0_0_20px_rgba(14,165,233,0.45)]'
  },
  slate: {
    idle: 'bg-slate-400/15 border-slate-400/15 text-slate-300/80 hover:bg-slate-400/30 hover:border-slate-300/60 hover:text-white',
    active: 'bg-gradient-to-b from-slate-500/55 to-slate-700/70 border-slate-300/80 text-white shadow-[0_0_18px_rgba(148,163,184,0.4)]'
  }
};

const DesktopDockItem = ({ item, mouseX, isActive, hasPulse, onSelect }) => {
  const ref = useRef(null);
  const [isHovered, setIsHovered] = useState(false);

  const distance = useTransform(mouseX, (val) => {
    const bounds = ref.current?.getBoundingClientRect() ?? { x: 0, width: 0 };
    return val - bounds.x - bounds.width / 2;
  });

  const sizeSync = useTransform(distance, [-135, -65, 0, 65, 135], [42, 50, 62, 50, 42]);
  const liftSync = useTransform(distance, [-110, 0, 110], [0, -5, 0]);
  const iconScaleSync = useTransform(distance, [-135, -65, 0, 65, 135], [1, 1.16, 1.38, 1.16, 1]);

  const size = useSpring(sizeSync, { mass: 0.1, stiffness: 220, damping: 16 });
  const y = useSpring(liftSync, { mass: 0.1, stiffness: 220, damping: 16 });
  const iconScale = useSpring(iconScaleSync, { mass: 0.1, stiffness: 220, damping: 16 });

  const palette = DOCK_TINTS[item.tint] || DOCK_TINTS.blue;

  return (
    <div className="relative flex flex-col items-center shrink-0">
      <AnimatePresence>
        {isHovered && (
          <motion.div
            initial={{ opacity: 0, y: 6, scale: 0.85 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 6, scale: 0.85 }}
            transition={{ duration: 0.14 }}
            style={{ bottom: 'calc(100% + 14px)' }}
            className="absolute left-1/2 -translate-x-1/2 pointer-events-none px-3.5 py-1.5 rounded-full bg-[#090b10] text-white border border-white/10 text-[10px] font-black uppercase tracking-[0.14em] whitespace-nowrap shadow-[0_10px_25px_rgba(0,0,0,0.65)] z-50"
          >
            {item.label}
          </motion.div>
        )}
      </AnimatePresence>

      <motion.button
        ref={ref}
        type="button"
        onClick={onSelect}
        onHoverStart={() => setIsHovered(true)}
        onHoverEnd={() => setIsHovered(false)}
        whileTap={{ scale: 0.92 }}
        style={{ width: size, height: size, y, borderRadius: '30%' }}
        aria-label={item.label}
        className={`relative border flex items-center justify-center transition-colors duration-200 backdrop-blur-md ${
          isActive ? palette.active : palette.idle
        }`}
      >
        <motion.div
          style={{ scale: iconScale }}
          className={`flex items-center justify-center ${isActive ? '-translate-y-0.5' : ''}`}
        >
          <item.icon size={18} strokeWidth={isActive || isHovered ? 2.2 : 1.75} />
        </motion.div>

        {isActive && (
          <span className="absolute bottom-1 left-1/2 -translate-x-1/2 w-1.5 h-1.5 rounded-full bg-white shadow-[0_0_6px_rgba(255,255,255,0.95)]" />
        )}

        {hasPulse && (
          <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
        )}
      </motion.button>
    </div>
  );
};

const NeuralDock = ({ desktopVisible = true }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, theme, notifications } = useStore();
  const [latestAppt, setLatestAppt] = useState(null);
  const [moreOpen, setMoreOpen] = useState(false);
  const mouseX = useMotionValue(Infinity);

  const isDark = theme === 'dark';

  useEffect(() => {
    setMoreOpen(false);
    if (user && (user.role === 'patient' || user.role === 'doctor')) {
      fetchLatestAppointment();
    }
  }, [user, location.pathname]);

  const fetchLatestAppointment = async () => {
    try {
      const endpoint = user.role === 'patient' ? '/appointments/patient-summary' : '/appointments/doctor-queue';
      const res = await api.get(endpoint);
      const appointments = user.role === 'patient' ? res.data.appointments : res.data;
      if (Array.isArray(appointments) && appointments.length > 0) {
        const active = appointments.find(a => ['Accepted', 'Live', 'Pending'].includes(a.status));
        setLatestAppt(active || appointments[0]);
      }
    } catch (err) {
      // ignore dock background sync failures
    }
  };

  // Full Desktop Dock items
  const menuItems = {
    patient: [
      { label: 'Home', icon: Home, path: '/patient/dashboard', tint: 'blue' },
      { label: 'Appointment Node', icon: Ticket, path: '/patient/consultation-details', tint: 'emerald', isInfo: true },
      { label: 'AI Analysis', icon: Brain, path: '/patient/ai-analysis', tint: 'purple' },
      { label: 'Supplements', icon: Pill, path: '/patient/medicine-search', tint: 'teal' },
      { label: 'AI Chat', icon: MessageSquare, path: '/patient/ai-chat', tint: 'indigo' },
      { label: 'Neural Messages', icon: MessageCircle, path: '/patient/chat', tint: 'blue' },
      { label: 'Specialist Search', icon: SearchIcon, path: '/patient/doctor-search', tint: 'teal' },
      { label: 'Reports', icon: FileText, path: '/patient/reports/upload', tint: 'indigo' },
      { label: 'Consult', icon: Video, path: '/patient/video-consult', tint: 'cyan' },
      { label: 'Cost', icon: Calculator, path: '/patient/cost-estimator', tint: 'amber' },
      { label: 'Tracker', icon: Clock, path: '/patient/medicine', tint: 'rose' },
      { label: 'Vitals', icon: Activity, path: '/patient/health', tint: 'sky' },
      { label: 'Prescriptions', icon: Clipboard, path: '/patient/prescriptions', tint: 'purple' },
      { label: 'Clinical History', icon: HistoryIcon, path: '/patient/history', tint: 'slate' },
    ],
    doctor: [
      { label: 'Dashboard', icon: Layout, path: '/doc-dashboard', tint: 'blue' },
      { label: 'Patient Queue', icon: Clock, path: '/doctor/queue', tint: 'amber', isInfo: true },
      { label: 'Clinical History', icon: HistoryIcon, path: '/doctor/history', tint: 'slate' },
      { label: 'Video Consult', icon: Video, path: '/doctor/video-consult', tint: 'cyan' },
      { label: 'AI Swarm', icon: Brain, path: '/doctor/ai-report', tint: 'purple' },
      { label: 'AI Chat', icon: MessageSquare, path: '/doctor/ai-chat', tint: 'indigo' },
      { label: 'Neural Messages', icon: MessageCircle, path: '/doctor/chat', tint: 'blue' },
      { label: 'Rx Writer', icon: FileUp, path: '/doctor/prescription', tint: 'emerald' },
      { label: 'Rx List', icon: Clipboard, path: '/doctor/prescriptions', tint: 'indigo' },
      { label: 'Referrals', icon: Users, path: '/doctor/referral', tint: 'teal' },
      { label: 'Doctor Network', icon: Users, path: '/doctor/network', tint: 'sky' },
    ],
    admin: [
      { label: 'Dashboard', icon: Home, path: '/admin-dashboard', tint: 'blue' },
      { label: 'Doctor Security', icon: Stethoscope, path: '/admin/doctors', tint: 'teal' },
      { label: 'Approvals', icon: ShieldCheck, path: '/admin/approvals', tint: 'emerald' },
      { label: 'Patient Security', icon: Users, path: '/admin/patients', tint: 'indigo' },
      { label: 'OP Tokens', icon: Clock, path: '/admin/op-tokens', tint: 'amber' },
      { label: 'Departments', icon: Layout, path: '/admin/departments', tint: 'slate' },
      { label: 'Governance', icon: Shield, path: '/admin/profile-governance', tint: 'rose' },
      { label: 'AI Monitoring', icon: Monitor, path: '/admin/ai-monitoring', tint: 'purple' },
      { label: 'Billing', icon: CreditCard, path: '/admin/billing', tint: 'rose' },
      { label: 'Audit Logs', icon: FileText, path: '/admin/audit-logs', tint: 'slate' },
      { label: 'Settings', icon: Settings, path: '/admin/system-settings', tint: 'blue' },
    ]
  };

  // Dedicated 4 primary thumb-friendly tabs + "More" sheet per role on mobile
  const mobilePrimaryTabs = {
    patient: [
      { label: 'Home', icon: Home, path: '/patient/dashboard', accent: 'text-blue-500', bg: 'bg-blue-500/15' },
      { label: 'Reports', icon: Brain, path: '/patient/ai-analysis', accent: 'text-purple-400', bg: 'bg-purple-500/15' },
      { label: 'Book OP', icon: Calendar, path: '/patient/book-op', accent: 'text-emerald-400', bg: 'bg-emerald-500/15', pulseDot: Boolean(latestAppt) },
      { label: 'Chat', icon: MessageCircle, path: '/patient/chat', accent: 'text-cyan-400', bg: 'bg-cyan-500/15' },
    ],
    doctor: [
      { label: 'Home', icon: Layout, path: '/doc-dashboard', accent: 'text-blue-500', bg: 'bg-blue-500/15' },
      { label: 'Queue', icon: Clock, path: '/doctor/queue', accent: 'text-amber-400', bg: 'bg-amber-500/15', pulseDot: Boolean(latestAppt) },
      { label: 'Write Rx', icon: FileUp, path: '/doctor/prescription', accent: 'text-emerald-400', bg: 'bg-emerald-500/15' },
      { label: 'Chat', icon: MessageCircle, path: '/doctor/chat', accent: 'text-cyan-400', bg: 'bg-cyan-500/15' },
    ],
    admin: [
      { label: 'Home', icon: Layout, path: '/admin-dashboard', accent: 'text-blue-500', bg: 'bg-blue-500/15' },
      { label: 'Approvals', icon: ShieldCheck, path: '/admin/approvals', accent: 'text-emerald-400', bg: 'bg-emerald-500/15' },
      { label: 'Tokens', icon: Ticket, path: '/admin/op-tokens', accent: 'text-amber-400', bg: 'bg-amber-500/15' },
      { label: 'Billing', icon: CreditCard, path: '/admin/billing', accent: 'text-rose-400', bg: 'bg-rose-500/15' },
    ]
  };

  const mobileMoreGrid = {
    patient: [
      { label: 'Upload Report', icon: FileText, path: '/patient/reports/upload', color: 'text-blue-400' },
      { label: 'Prescriptions', icon: Clipboard, path: '/patient/prescriptions', color: 'text-indigo-400' },
      { label: 'Med Assistant', icon: Pill, path: '/patient/medicine-search', color: 'text-emerald-400' },
      { label: 'Med Tracker', icon: Clock, path: '/patient/medicine', color: 'text-rose-400' },
      { label: 'Health Vitals', icon: Activity, path: '/patient/health', color: 'text-cyan-400' },
      { label: 'Clinical History', icon: HistoryIcon, path: '/patient/history', color: 'text-slate-300' },
      { label: 'Appointment Node', icon: Ticket, path: '/patient/consultation-details', color: 'text-emerald-400' },
      { label: 'Find Doctor', icon: SearchIcon, path: '/patient/doctor-search', color: 'text-teal-400' },
      { label: 'AI Chat', icon: MessageSquare, path: '/patient/ai-chat', color: 'text-purple-400' },
      { label: 'Cost Estimator', icon: Calculator, path: '/patient/cost-estimator', color: 'text-amber-400' },
      { label: 'Review Doctors', icon: Star, path: '/patient/give-review', color: 'text-amber-400' },
      { label: 'Profile & QR', icon: QrCode, path: '/patient/profile', color: 'text-blue-400' },
    ],
    doctor: [
      { label: 'Prescriptions', icon: Clipboard, path: '/doctor/prescriptions', color: 'text-indigo-400' },
      { label: 'AI Swarm', icon: Brain, path: '/doctor/ai-report', color: 'text-purple-400' },
      { label: 'Clinical History', icon: HistoryIcon, path: '/doctor/history', color: 'text-slate-300' },
      { label: 'Follow-ups', icon: Calendar, path: '/doctor/followups', color: 'text-amber-400' },
      { label: 'Referrals', icon: Users, path: '/doctor/referral', color: 'text-teal-400' },
      { label: 'Doctor Network', icon: Stethoscope, path: '/doctor/network', color: 'text-sky-400' },
      { label: 'AI Chat', icon: MessageSquare, path: '/doctor/ai-chat', color: 'text-indigo-400' },
      { label: 'My Profile', icon: UserIcon, path: '/doctor/profile', color: 'text-blue-400' },
      { label: 'Settings', icon: Settings, path: '/doctor/settings', color: 'text-zinc-400' },
    ],
    admin: [
      { label: 'Manage Doctors', icon: Stethoscope, path: '/admin/doctors', color: 'text-teal-400' },
      { label: 'Manage Patients', icon: Users, path: '/admin/patients', color: 'text-indigo-400' },
      { label: 'Doctor Reviews', icon: Star, path: '/admin/reviews', color: 'text-amber-400' },
      { label: 'Departments', icon: Layout, path: '/admin/departments', color: 'text-purple-400' },
      { label: 'AI Monitoring', icon: Monitor, path: '/admin/ai-monitoring', color: 'text-sky-400' },
      { label: 'Governance', icon: Shield, path: '/admin/profile-governance', color: 'text-emerald-400' },
      { label: 'Audit Logs', icon: FileText, path: '/admin/audit-logs', color: 'text-slate-300' },
      { label: 'System Settings', icon: Settings, path: '/admin/settings', color: 'text-blue-400' },
      { label: 'Admin Profile', icon: UserIcon, path: '/admin/profile', color: 'text-zinc-300' },
    ]
  };

  const role = (user && menuItems[user.role]) ? user.role : 'patient';
  const currentRoleItems = menuItems[role];
  const primaryTabs = mobilePrimaryTabs[role];
  const moreItems = mobileMoreGrid[role];
  const isMoreTabActive = moreItems.some(item => location.pathname === item.path);

  const unreadNotifCount = (notifications || []).filter(n => !n.isRead).length;

  return (
    <>
      {/* DESKTOP FLOATING MACOS-STYLE WAVE DOCK (WEB ONLY) */}
      {desktopVisible && (
        <div className="hidden md:block fixed bottom-5 left-1/2 -translate-x-1/2 z-[100] max-w-[95vw]">
          <motion.nav
            initial={{ y: 50, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ duration: 0.45, ease: "easeOut" }}
            onMouseMove={(e) => mouseX.set(e.clientX)}
            onMouseLeave={() => mouseX.set(Infinity)}
            className={`flex items-center h-[64px] gap-1.5 lg:gap-2 px-3 lg:px-3.5 rounded-full border backdrop-blur-2xl overflow-visible transition-colors duration-300 ${
              isDark
                ? 'bg-[#10131a]/92 border-white/[0.08] shadow-[0_24px_60px_rgba(0,0,0,0.85)]'
                : 'bg-[#2b2f3a]/90 border-white/15 shadow-[0_24px_60px_rgba(15,23,42,0.32)]'
            }`}
          >
            {currentRoleItems.map((item) => (
              <DesktopDockItem
                key={item.path}
                item={item}
                mouseX={mouseX}
                isActive={location.pathname === item.path}
                hasPulse={Boolean(item.isInfo && latestAppt)}
                onSelect={() => navigate(item.path)}
              />
            ))}
          </motion.nav>
        </div>
      )}

      {/* MOBILE "MORE TOOLS" BOTTOM SHEET DRAWER */}
      <AnimatePresence>
        {moreOpen && (
          <div className="md:hidden fixed inset-0 z-[950] flex flex-col justify-end">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMoreOpen(false)}
              className="absolute inset-0 bg-black/75 backdrop-blur-sm"
            />
            <motion.div
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ type: 'spring', damping: 28, stiffness: 320 }}
              className={`relative z-10 rounded-t-[32px] border-t p-5 pb-24 max-h-[78vh] overflow-y-auto shadow-2xl ${
                isDark
                  ? 'bg-[#090B10] border-white/15 text-white'
                  : 'bg-white border-slate-200 text-slate-800'
              }`}
            >
              <div className="w-10 h-1 rounded-full bg-zinc-600/50 mx-auto mb-4" />
              <div className="flex items-center justify-between mb-5 px-1">
                <div className="text-left">
                  <p className="text-[9px] font-black uppercase tracking-[0.3em] text-blue-500">
                    {role.toUpperCase()} PORTAL MENU
                  </p>
                  <h3 className="text-base font-black uppercase tracking-tight">All Clinical Tools</h3>
                </div>
                <button
                  type="button"
                  onClick={() => setMoreOpen(false)}
                  className={`p-2 rounded-xl border ${
                    isDark ? 'bg-white/5 border-white/10 text-zinc-400' : 'bg-slate-100 border-slate-200 text-slate-600'
                  }`}
                >
                  <X size={18} />
                </button>
              </div>

              <div className="grid grid-cols-3 gap-3">
                {moreItems.map((item) => {
                  const active = location.pathname === item.path;
                  return (
                    <button
                      key={item.path}
                      type="button"
                      onClick={() => {
                        setMoreOpen(false);
                        navigate(item.path);
                      }}
                      className={`p-3.5 rounded-2xl border flex flex-col items-center justify-center gap-2 text-center transition-all active:scale-95 ${
                        active
                          ? 'bg-blue-600/15 border-blue-500/40 shadow-lg shadow-blue-500/10'
                          : isDark
                          ? 'bg-white/[0.04] border-white/5 hover:bg-white/10'
                          : 'bg-slate-50 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${
                        active
                          ? 'bg-blue-600 text-white'
                          : isDark
                          ? 'bg-white/5'
                          : 'bg-white border border-slate-200'
                      } ${active ? '' : item.color}`}>
                        <item.icon size={19} />
                      </div>
                      <span className={`text-[9px] font-black uppercase tracking-wider leading-tight line-clamp-2 ${
                        active ? 'text-blue-400' : isDark ? 'text-zinc-300' : 'text-slate-700'
                      }`}>
                        {item.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* MOBILE NATIVE-STYLE BOTTOM NAVIGATION BAR */}
      <nav
        aria-label="Mobile Bottom Navigation"
        className={`md:hidden fixed bottom-0 inset-x-0 z-[960] border-t backdrop-blur-2xl transition-colors duration-300 ${
          isDark
            ? 'bg-[#080A0F]/95 border-white/10 shadow-[0_-12px_35px_rgba(0,0,0,0.8)]'
            : 'bg-white/95 border-slate-200 shadow-[0_-8px_25px_rgba(15,23,42,0.08)]'
        }`}
        style={{ paddingBottom: 'max(6px, env(safe-area-inset-bottom))' }}
      >
        <div className="grid grid-cols-5 items-center max-w-lg mx-auto px-1 pt-1.5 pb-1">
          {primaryTabs.map((tab) => {
            const isActive = location.pathname === tab.path;
            return (
              <button
                key={tab.path}
                type="button"
                onClick={() => {
                  setMoreOpen(false);
                  navigate(tab.path);
                }}
                className="relative flex flex-col items-center justify-center py-1.5 px-1 rounded-2xl transition-all active:scale-90"
              >
                {isActive && (
                  <motion.span
                    layoutId="mobileBottomBarIndicator"
                    className="absolute top-0 w-6 h-0.5 rounded-full bg-blue-500 shadow-[0_0_8px_rgba(59,130,246,0.9)]"
                  />
                )}
                <div className={`relative w-10 h-7 rounded-xl flex items-center justify-center transition-all ${
                  isActive
                    ? `${tab.bg} ${tab.accent}`
                    : isDark
                    ? 'text-zinc-400'
                    : 'text-slate-500'
                }`}>
                  <tab.icon size={19} strokeWidth={isActive ? 2.5 : 2} />
                  {tab.pulseDot && (
                    <span className="absolute top-0.5 right-1.5 w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                  )}
                </div>
                <span className={`text-[9px] font-black uppercase tracking-wider mt-0.5 truncate max-w-full ${
                  isActive
                    ? isDark ? 'text-white' : 'text-slate-900'
                    : isDark ? 'text-zinc-500' : 'text-slate-500'
                }`}>
                  {tab.label}
                </span>
              </button>
            );
          })}

          {/* 5th Tab: More Tools Drawer */}
          <button
            type="button"
            onClick={() => setMoreOpen((prev) => !prev)}
            className="relative flex flex-col items-center justify-center py-1.5 px-1 rounded-2xl transition-all active:scale-90"
          >
            {(moreOpen || isMoreTabActive) && (
              <span className="absolute top-0 w-6 h-0.5 rounded-full bg-blue-500 shadow-[0_0_8px_rgba(59,130,246,0.9)]" />
            )}
            <div className={`relative w-10 h-7 rounded-xl flex items-center justify-center transition-all ${
              moreOpen || isMoreTabActive
                ? 'bg-blue-500/15 text-blue-400'
                : isDark
                ? 'text-zinc-400'
                : 'text-slate-500'
            }`}>
              <LayoutGrid size={19} strokeWidth={moreOpen || isMoreTabActive ? 2.5 : 2} />
              {unreadNotifCount > 0 && (
                <span className="absolute top-0.5 right-1.5 w-2 h-2 rounded-full bg-blue-500" />
              )}
            </div>
            <span className={`text-[9px] font-black uppercase tracking-wider mt-0.5 ${
              moreOpen || isMoreTabActive
                ? isDark ? 'text-white' : 'text-slate-900'
                : isDark ? 'text-zinc-500' : 'text-slate-500'
            }`}>
              More
            </span>
          </button>
        </div>
      </nav>
    </>
  );
};

export default NeuralDock;
