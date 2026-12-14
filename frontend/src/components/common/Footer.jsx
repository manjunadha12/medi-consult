import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Shield, Cpu, Globe, Scale, X, Lock, CheckCircle2,
  Activity, ArrowUpRight, Headphones, Mail, Server, Sparkles, FileCheck2
} from 'lucide-react';
import useStore from '../../store/useStore';

const COMPLIANCE_DOCS = {
  eula: {
    title: 'End User License Agreement',
    subtitle: 'Clinical Terminal Usage & AI Decision Support',
    points: [
      'Medi Consult Ultra is licensed strictly for authorized clinical telemetry, patient record synchronization, and physician-supervised workflow support.',
      'AI synthesis, bone fracture screening (EfficientNet-B4), and cost estimates provide clinical decision support only and require qualified medical verification.',
      'Unauthorized redistribution, automated scraping, or credential sharing across clinical nodes is strictly prohibited.'
    ]
  },
  privacy: {
    title: 'Privacy Protocol 4.1',
    subtitle: 'HIPAA & End-to-End Encrypted Health Storage',
    points: [
      'All patient vitals, uploaded medical reports, prescriptions, and clinical chat payloads are encrypted in transit and protected with AES-256 GCM storage standards.',
      'Access tokens and QR consultation sessions are scoped strictly to authenticated patient, doctor, and hospital administrator roles.',
      'Immutable audit logs track verification actions and clinical modifications for institutional compliance.'
    ]
  },
  rights: {
    title: 'Global Medical Data Rights',
    subtitle: 'Patient Sovereignty & Portable Clinical Archive',
    points: [
      'Patients retain full ownership of uploaded lab reports, diagnostic histories, prescriptions, and biometric health logs.',
      'Records can be exported or printed at any time directly from your Clinical History and Prescription portals.',
      'Institutional sharing occurs only with verified care providers during active OP consultations or approved referrals.'
    ]
  },
  audit: {
    title: 'Audit & Access Governance',
    subtitle: 'Zero-Trust Role Verification & Device Tracking',
    points: [
      'Every clinical endpoint verifies JWT identity signatures, role permissions, and active device sessions in real time.',
      'Critical actions—including physician approvals, OP token state changes, and diagnostic edits—are stamped with operator IDs.',
      'Suspicious session tokens can be revoked immediately from your security settings console.'
    ]
  }
};

const QUICK_MODULES = {
  patient: [
    { label: 'AI Report Analyzer', path: '/patient/ai-analysis' },
    { label: 'Specialist & Hospital Finder', path: '/patient/doctor-search' },
    { label: 'Medicine Assistant', path: '/patient/medicine-search' },
    { label: 'Diagnostic Vitals Matrix', path: '/patient/health' },
  ],
  doctor: [
    { label: 'Consultation Queue', path: '/doctor/queue' },
    { label: 'AI Swarm Review', path: '/doctor/ai-report' },
    { label: 'Prescription Terminal', path: '/doctor/prescription' },
    { label: 'Video Consultation', path: '/doctor/video-consult' },
  ],
  admin: [
    { label: 'Approval Center', path: '/admin/approvals' },
    { label: 'OP Token Telemetry', path: '/admin/op-tokens' },
    { label: 'AI Node Monitoring', path: '/admin/ai-monitoring' },
    { label: 'System Settings', path: '/admin/system-settings' },
  ]
};

const Footer = () => {
  const navigate = useNavigate();
  const { theme, user } = useStore();
  const [activeDoc, setActiveDoc] = useState(null);
  const isDark = theme === 'dark';

  const isNative = typeof window !== 'undefined' && (
    window.location.origin.startsWith('capacitor:') ||
    (window.location.origin.includes('://localhost') && !window.location.port)
  );

  if (isNative) return null;

  const docContent = activeDoc ? COMPLIANCE_DOCS[activeDoc] : null;
  const roleModules = QUICK_MODULES[user?.role] || QUICK_MODULES.patient;

  return (
    <>
      <footer
        className={`mt-auto w-full border-t pt-10 pb-24 px-5 sm:px-10 transition-colors duration-500 relative overflow-hidden ${
          isDark
            ? 'bg-gradient-to-b from-[#080A10] to-[#050608] border-white/[0.08] text-zinc-400'
            : 'bg-gradient-to-b from-slate-50 to-white border-slate-200 text-slate-600'
        }`}
      >
        {/* Subtle ambient accent */}
        {isDark && (
          <>
            <div className="pointer-events-none absolute top-0 left-1/4 w-[420px] h-[180px] bg-blue-600/10 blur-[120px] rounded-full -translate-y-1/2" />
            <div className="pointer-events-none absolute top-0 right-1/4 w-[360px] h-[160px] bg-indigo-600/10 blur-[120px] rounded-full -translate-y-1/2" />
            <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-blue-500/40 to-transparent" />
          </>
        )}

        <div className="max-w-[1520px] mx-auto relative z-10 space-y-8">
          {/* 4-Column Modern Clinical Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-8 lg:gap-10 text-left">

            {/* Brand, Architecture & Compliance Badges */}
            <div className="lg:col-span-4 space-y-4">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 bg-gradient-to-br from-blue-600 via-blue-500 to-indigo-700 rounded-2xl flex items-center justify-center text-white shadow-[0_8px_24px_rgba(37,99,235,0.35)] shrink-0">
                  <Cpu size={20} />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className={`text-lg font-black uppercase tracking-tight ${isDark ? 'text-white' : 'text-slate-900'}`}>
                      Medi Consult <span className="bg-clip-text text-transparent bg-gradient-to-r from-blue-500 to-cyan-400">Ultra</span>
                    </h2>
                    <span className={`px-2 py-0.5 rounded-md text-[8px] font-black uppercase tracking-wider border ${
                      isDark ? 'bg-white/5 border-white/10 text-zinc-300' : 'bg-slate-100 border-slate-200 text-slate-700'
                    }`}>
                      v2.4.1
                    </span>
                  </div>
                  <p className="text-[9px] font-black uppercase tracking-[0.22em] text-blue-500 mt-0.5">
                    Neural Clinical Operating System
                  </p>
                </div>
              </div>

              <p className={`text-xs leading-relaxed max-w-md ${isDark ? 'text-zinc-400' : 'text-slate-600'}`}>
                AI-Integrated Clinical Registry &amp; Swarm Diagnostic Interface. Built for decentralized hospital synchronization, radiographic ML screening, and real-time patient telemetry.
              </p>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-[9px] font-black uppercase tracking-wider text-emerald-500">
                  <span className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-pulse" />
                  HIPAA Compliant Node Active
                </span>
                <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full border text-[9px] font-black uppercase tracking-wider ${
                  isDark ? 'bg-blue-500/10 border-blue-500/20 text-blue-400' : 'bg-blue-50 border-blue-200 text-blue-600'
                }`}>
                  <Lock size={10} /> 256-Bit Encrypted
                </span>
              </div>
            </div>

            {/* Quick Clinical Modules */}
            <div className="lg:col-span-3 space-y-3.5">
              <h3 className={`text-[10px] font-black uppercase tracking-[0.26em] flex items-center gap-2 ${
                isDark ? 'text-blue-400' : 'text-blue-600'
              }`}>
                <Sparkles size={12} /> Clinical Modules
              </h3>
              <ul className="space-y-2">
                {roleModules.map((mod) => (
                  <li key={mod.path}>
                    <button
                      type="button"
                      onClick={() => navigate(mod.path)}
                      className={`group w-full flex items-center justify-between px-3 py-2 rounded-xl border text-[10px] font-bold uppercase tracking-wider transition-all cursor-pointer ${
                        isDark
                          ? 'bg-white/[0.02] border-white/[0.05] text-zinc-400 hover:text-white hover:bg-white/[0.06] hover:border-blue-500/30'
                          : 'bg-white border-slate-200 text-slate-600 hover:text-blue-600 hover:border-blue-300'
                      }`}
                    >
                      <span>{mod.label}</span>
                      <ArrowUpRight size={13} className="opacity-40 group-hover:opacity-100 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all" />
                    </button>
                  </li>
                ))}
              </ul>
            </div>

            {/* Security & Governance */}
            <div className="lg:col-span-2 space-y-3.5">
              <h3 className={`text-[10px] font-black uppercase tracking-[0.26em] flex items-center gap-2 ${
                isDark ? 'text-blue-400' : 'text-blue-600'
              }`}>
                <Shield size={12} /> Security Node
              </h3>
              <ul className="space-y-2">
                {[
                  { id: 'eula', label: 'End User License', icon: Scale },
                  { id: 'privacy', label: 'Privacy Protocol 4.1', icon: Shield },
                  { id: 'rights', label: 'Medical Data Rights', icon: Globe },
                  { id: 'audit', label: 'Audit Governance', icon: FileCheck2 },
                ].map((doc) => (
                  <li key={doc.id}>
                    <button
                      type="button"
                      onClick={() => setActiveDoc(doc.id)}
                      className={`flex items-center gap-2.5 w-full py-1.5 text-[10px] font-bold uppercase tracking-wider transition-colors cursor-pointer ${
                        isDark ? 'text-zinc-400 hover:text-blue-400' : 'text-slate-600 hover:text-blue-600'
                      }`}
                    >
                      <doc.icon size={13} className="shrink-0 opacity-75" />
                      <span>{doc.label}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>

            {/* System Telemetry & Support Card */}
            <div className="lg:col-span-3 space-y-3.5">
              <h3 className={`text-[10px] font-black uppercase tracking-[0.26em] flex items-center gap-2 ${
                isDark ? 'text-blue-400' : 'text-blue-600'
              }`}>
                <Server size={12} /> System Telemetry
              </h3>
              <div className={`p-4 rounded-2xl border space-y-2.5 ${
                isDark ? 'bg-white/[0.03] border-white/[0.07]' : 'bg-white border-slate-200 shadow-sm'
              }`}>
                <div className="flex justify-between items-center text-[9px] font-black uppercase tracking-wider">
                  <span className="text-zinc-500">Node Status</span>
                  <span className="text-emerald-500 flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" /> Operational (99.98%)
                  </span>
                </div>
                <div className="flex justify-between items-center text-[9px] font-black uppercase tracking-wider">
                  <span className="text-zinc-500">Clinical ML</span>
                  <span className={isDark ? 'text-zinc-300' : 'text-slate-700'}>EfficientNet-B4 + Local</span>
                </div>
                <div className="flex justify-between items-center text-[9px] font-black uppercase tracking-wider">
                  <span className="text-zinc-500">Encryption</span>
                  <span className={isDark ? 'text-blue-400' : 'text-blue-600'}>AES-256 GCM</span>
                </div>
                <div className={`pt-2.5 mt-1 border-t flex flex-wrap items-center justify-between gap-2 text-[9px] font-bold ${
                  isDark ? 'border-white/[0.06] text-zinc-400' : 'border-slate-100 text-slate-600'
                }`}>
                  <span className="inline-flex items-center gap-1.5">
                    <Headphones size={12} className="text-blue-500" /> 24/7 Clinical Desk
                  </span>
                  <span className="inline-flex items-center gap-1 text-[9px] font-black tracking-wide text-blue-400">
                    <Mail size={11} /> support@mediconsult.io
                  </span>
                </div>
              </div>
            </div>

          </div>

          {/* Bottom Copyright & Live Sync Strip */}
          <div className={`pt-5 border-t flex flex-col sm:flex-row justify-between items-center gap-3 ${
            isDark ? 'border-white/[0.06]' : 'border-slate-200'
          }`}>
            <p className="text-[9px] font-black uppercase tracking-[0.26em] text-center sm:text-left">
              © {new Date().getFullYear()} MEDI CONSULT GLOBAL REGISTRY. ALL RIGHTS RESERVED.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-4 text-[8px] font-black uppercase tracking-widest opacity-70">
              <span className="inline-flex items-center gap-1.5">
                <Activity size={11} className="text-emerald-500" /> Cloud Synchronization
              </span>
              <span>•</span>
              <span>Neural Core Logs</span>
              <span>•</span>
              <span>TLS 1.3 Verified</span>
            </div>
          </div>
        </div>
      </footer>

      {/* Compliance Protocol Info Modal */}
      {docContent && (
        <div
          className="fixed inset-0 z-[2100] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setActiveDoc(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={`w-full max-w-lg rounded-[28px] border p-6 sm:p-7 shadow-2xl text-left ${
              isDark ? 'bg-[#0C0E14] border-white/10 text-zinc-200' : 'bg-white border-slate-200 text-slate-800'
            }`}
          >
            <div className="flex items-start justify-between gap-4 mb-5">
              <div>
                <p className="text-[9px] font-black uppercase tracking-[0.25em] text-blue-500">Security Node</p>
                <h3 className="text-lg font-black uppercase tracking-tight mt-0.5">{docContent.title}</h3>
                <p className="text-[11px] font-semibold text-zinc-500 mt-0.5">{docContent.subtitle}</p>
              </div>
              <button
                type="button"
                onClick={() => setActiveDoc(null)}
                className={`p-2 rounded-xl border transition-colors ${
                  isDark ? 'bg-white/5 border-white/10 text-zinc-400 hover:text-white' : 'bg-slate-100 border-slate-200 text-slate-500 hover:text-slate-900'
                }`}
              >
                <X size={16} />
              </button>
            </div>
            <ul className="space-y-3">
              {docContent.points.map((point, idx) => (
                <li key={idx} className={`flex items-start gap-2.5 p-3 rounded-2xl border text-xs leading-relaxed ${
                  isDark ? 'bg-white/[0.03] border-white/5 text-zinc-300' : 'bg-slate-50 border-slate-200 text-slate-700'
                }`}>
                  <CheckCircle2 size={15} className="text-emerald-500 shrink-0 mt-0.5" />
                  <span>{point}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </>
  );
};

export default Footer;
