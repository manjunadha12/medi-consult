import React, { useState, useEffect } from 'react';
import Sidebar from '../common/Sidebar';
import Navbar from '../common/Navbar';
import api from '../../utils/api';
import {
  Settings, Cpu, Shield, Key, Bell, Database, Save, Activity, Monitor,
  IndianRupee, Clock, Lock, CheckCircle2, AlertTriangle, RefreshCw,
  HardDrive, Smartphone, Zap, Server, ShieldCheck, ArrowRight, Loader2,
  Check, FileText, UserCheck, AlertCircle
} from 'lucide-react';
import { toast } from 'react-hot-toast';
import useStore from '../../store/useStore';
import DeviceSessionsManager from '../common/DeviceSessionsManager';

const SystemSettings = () => {
  const { theme, navigationType, setNavigationType } = useStore();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [backingUp, setBackingUp] = useState(false);
  const [telemetry, setTelemetry] = useState(null);

  // Core Clinical & Platform Config
  const [config, setConfig] = useState({
    // Clinical OP & Queue Protocol
    maxOPPerDoctor: 50,
    appointmentSlotDuration: 15,
    defaultOpFee: 300,
    specialistOpFee: 500,
    emergencyOpFee: 800,
    autoAdvanceQueue: true,

    // Financial & Reconciliation Protocol
    upiVpa: 'mediconsult@icici',
    requirePaymentProof: true,
    autoDispatchVerificationDetails: true,

    // Security & Compliance
    singleSessionEnforcement: true,
    sessionTimeoutMinutes: 60,
    maintenanceMode: false,
    maintenanceMessage: 'System undergoing scheduled clinical maintenance. Teleconsultations will resume shortly.',

    // Neural Engine Controls
    localRuleEngineActive: true,
    zeroCloudEnforced: true,

    // Telemetry
    lastBackupTimestamp: null
  });

  const fetchSettings = async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/admin/settings');
      if (data?.settings) {
        setConfig(prev => ({ ...prev, ...data.settings }));
      }
      if (data?.telemetry) {
        setTelemetry(data.telemetry);
      }
    } catch (err) {
      console.error("Failed to load settings:", err);
      toast.error("Could not fetch core system configurations");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSettings();
  }, []);

  const handleSave = async (e) => {
    if (e) e.preventDefault();
    setSaving(true);
    try {
      const { data } = await api.put('/admin/settings', config);
      toast.success(data?.message || "System core configuration synchronized successfully!");
      if (data?.settings) {
        setConfig(prev => ({ ...prev, ...data.settings }));
      }
    } catch (err) {
      console.error("Settings save error:", err);
      toast.error(err.response?.data?.message || "Failed to update system settings");
    } finally {
      setSaving(false);
    }
  };

  const handleBackup = async () => {
    setBackingUp(true);
    try {
      const { data } = await api.post('/admin/backup');
      toast.success(data?.message || "Database cluster snapshot synchronized!");
      if (data?.timestamp) {
        setConfig(prev => ({ ...prev, lastBackupTimestamp: data.timestamp }));
      }
    } catch (err) {
      toast.error("Cluster backup failed");
    } finally {
      setBackingUp(false);
    }
  };

  const updateField = (key, value) => {
    setConfig(prev => ({ ...prev, [key]: value }));
  };

  return (
    <div className={`flex min-h-screen transition-colors duration-500 text-left ${theme === 'dark' ? 'bg-[#050505] text-zinc-300' : 'bg-[#F8FAFC] text-slate-600'} pb-24`}>
      <Sidebar role="admin" />
      <div className="flex-1 flex flex-col overflow-hidden relative">
        <Navbar />
        <main className="flex-1 overflow-y-auto p-6 space-y-8 custom-scrollbar relative z-10">
          <div className="max-w-6xl mx-auto space-y-8">

            {/* Header */}
            <header className="flex flex-col md:flex-row justify-between items-start md:items-end gap-6 pb-2 border-b border-white/5">
              <div className="text-left">
                <div className="flex items-center gap-2 mb-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-blue-500 animate-pulse"></span>
                  <p className="text-[10px] font-black text-blue-500 uppercase tracking-[0.3em]">Institutional Infrastructure Node</p>
                </div>
                <h1 className={`text-3xl lg:text-4xl font-black uppercase tracking-tight ${theme === 'dark' ? 'text-white' : 'text-slate-800'}`}>
                  System Core Settings
                </h1>
                <p className="text-zinc-500 font-bold uppercase text-[10px] tracking-widest mt-1">
                  Clinical OP limits, institutional payment gateways, session security & local offline neural engine parameters
                </p>
              </div>

              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={fetchSettings}
                  disabled={loading}
                  className={`border px-5 py-3 rounded-2xl font-black text-[10px] uppercase tracking-widest flex items-center gap-2 transition-all ${
                    theme === 'dark' ? 'bg-white/5 border-white/10 text-zinc-400 hover:text-white' : 'bg-white border-slate-200 text-slate-700'
                  }`}
                >
                  <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
                  <span>Refresh Node</span>
                </button>
                <button
                  type="button"
                  onClick={handleSave}
                  disabled={saving}
                  className="bg-blue-600 hover:bg-blue-500 text-white px-7 py-3 rounded-2xl font-black text-[10px] uppercase tracking-widest shadow-xl shadow-blue-600/30 flex items-center gap-2.5 transition-all active:scale-95 disabled:opacity-50"
                >
                  {saving ? <Loader2 size={15} className="animate-spin" /> : <Save size={15} />}
                  <span>{saving ? 'Syncing...' : 'Save Settings'}</span>
                </button>
              </div>
            </header>

            {/* Telemetry Health Strip */}
            {telemetry && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                <div className={`p-4 rounded-3xl border transition-all ${theme === 'dark' ? 'bg-white/[0.02] border-white/5' : 'bg-white border-slate-100 shadow-sm'}`}>
                  <p className="text-[9px] font-black uppercase tracking-widest text-zinc-500">Database Node</p>
                  <p className="text-sm font-black text-emerald-400 mt-1 flex items-center gap-1.5">
                    <Database size={14} /> Connected
                  </p>
                  <p className="text-[8px] text-zinc-500 font-mono mt-0.5">mediconsult_official</p>
                </div>
                <div className={`p-4 rounded-3xl border transition-all ${theme === 'dark' ? 'bg-white/[0.02] border-white/5' : 'bg-white border-slate-100 shadow-sm'}`}>
                  <p className="text-[9px] font-black uppercase tracking-widest text-zinc-500">Neural Rule Engine</p>
                  <p className="text-sm font-black text-purple-400 mt-1 flex items-center gap-1.5">
                    <Cpu size={14} /> 100% Offline
                  </p>
                  <p className="text-[8px] text-zinc-500 font-mono mt-0.5">Zero Cloud Calls</p>
                </div>
                <div className={`p-4 rounded-3xl border transition-all ${theme === 'dark' ? 'bg-white/[0.02] border-white/5' : 'bg-white border-slate-100 shadow-sm'}`}>
                  <p className="text-[9px] font-black uppercase tracking-widest text-zinc-500">Registered Users</p>
                  <p className="text-base font-black text-blue-400 mt-1 flex items-center gap-1.5">
                    <UserCheck size={14} /> {telemetry.totalUsers || 0} Nodes
                  </p>
                  <p className="text-[8px] text-zinc-500 font-mono mt-0.5">Active Directory</p>
                </div>
                <div className={`p-4 rounded-3xl border transition-all ${theme === 'dark' ? 'bg-white/[0.02] border-white/5' : 'bg-white border-slate-100 shadow-sm'}`}>
                  <p className="text-[9px] font-black uppercase tracking-widest text-zinc-500">Recorded OP Consultations</p>
                  <p className="text-base font-black text-amber-400 mt-1 flex items-center gap-1.5">
                    <FileText size={14} /> {telemetry.totalAppointments || 0} Consults
                  </p>
                  <p className="text-[8px] text-zinc-500 font-mono mt-0.5">Sequential Tokens</p>
                </div>
              </div>
            )}

            {/* Maintenance Banner if Active */}
            {config.maintenanceMode && (
              <div className="p-5 rounded-3xl bg-amber-500/10 border border-amber-500/30 flex items-start gap-4 text-amber-300">
                <AlertTriangle size={24} className="text-amber-400 shrink-0 mt-0.5" />
                <div>
                  <h4 className="text-xs font-black uppercase tracking-widest text-amber-400">Maintenance Mode Active</h4>
                  <p className="text-xs text-zinc-300 mt-1">{config.maintenanceMessage}</p>
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">

              {/* CARD 1: Clinical OP & Queue Protocol */}
              <div className={`p-8 rounded-[36px] border shadow-xl space-y-6 transition-all duration-500 ${
                theme === 'dark' ? 'bg-[#0A0A0B] border-white/5 shadow-2xl' : 'bg-white border-slate-100 shadow-sm'
              }`}>
                <div className="flex items-center justify-between pb-3 border-b border-white/5">
                  <h3 className={`text-xs font-black uppercase tracking-[0.2em] flex items-center gap-2.5 ${theme === 'dark' ? 'text-white' : 'text-slate-800'}`}>
                    <Activity size={18} className="text-emerald-500" />
                    <span>Clinical OP & Queue Rules</span>
                  </h3>
                  <span className="text-[9px] font-black uppercase text-emerald-400 bg-emerald-500/10 px-3 py-1 rounded-full border border-emerald-500/20">
                    Live Protocol
                  </span>
                </div>

                <div className="space-y-5">
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-1.5 text-left">
                      <label className="text-[9px] font-black text-zinc-400 uppercase tracking-wider flex items-center gap-1">
                        Max Daily Tokens / Doctor
                      </label>
                      <input
                        type="number"
                        min="1"
                        max="200"
                        value={config.maxOPPerDoctor}
                        onChange={e => updateField('maxOPPerDoctor', parseInt(e.target.value) || 50)}
                        className={`w-full p-3.5 rounded-2xl border font-black text-sm outline-none transition-all ${
                          theme === 'dark' ? 'bg-white/5 border-white/10 text-white focus:border-emerald-500' : 'bg-slate-50 border-slate-200 text-slate-800'
                        }`}
                      />
                    </div>

                    <div className="space-y-1.5 text-left">
                      <label className="text-[9px] font-black text-zinc-400 uppercase tracking-wider flex items-center gap-1">
                        Slot Duration (Mins)
                      </label>
                      <input
                        type="number"
                        min="5"
                        max="120"
                        value={config.appointmentSlotDuration}
                        onChange={e => updateField('appointmentSlotDuration', parseInt(e.target.value) || 15)}
                        className={`w-full p-3.5 rounded-2xl border font-black text-sm outline-none transition-all ${
                          theme === 'dark' ? 'bg-white/5 border-white/10 text-white focus:border-emerald-500' : 'bg-slate-50 border-slate-200 text-slate-800'
                        }`}
                      />
                    </div>
                  </div>

                  {/* Fee Matrix */}
                  <div className="p-4 rounded-2xl bg-white/[0.02] border border-white/5 space-y-3">
                    <p className="text-[9px] font-black text-zinc-500 uppercase tracking-widest">Base Consultation Fee Structure (₹)</p>
                    <div className="grid grid-cols-3 gap-3">
                      <div>
                        <label className="text-[8px] font-black text-zinc-400 uppercase block mb-1">General OPD</label>
                        <div className="relative">
                          <span className="absolute left-3 top-3 text-xs text-zinc-500">₹</span>
                          <input
                            type="number"
                            value={config.defaultOpFee}
                            onChange={e => updateField('defaultOpFee', parseInt(e.target.value) || 300)}
                            className="w-full pl-7 pr-3 py-2.5 rounded-xl bg-white/5 border border-white/10 font-black text-xs text-white outline-none"
                          />
                        </div>
                      </div>
                      <div>
                        <label className="text-[8px] font-black text-zinc-400 uppercase block mb-1">Specialist</label>
                        <div className="relative">
                          <span className="absolute left-3 top-3 text-xs text-zinc-500">₹</span>
                          <input
                            type="number"
                            value={config.specialistOpFee}
                            onChange={e => updateField('specialistOpFee', parseInt(e.target.value) || 500)}
                            className="w-full pl-7 pr-3 py-2.5 rounded-xl bg-white/5 border border-white/10 font-black text-xs text-white outline-none"
                          />
                        </div>
                      </div>
                      <div>
                        <label className="text-[8px] font-black text-zinc-400 uppercase block mb-1">Emergency</label>
                        <div className="relative">
                          <span className="absolute left-3 top-3 text-xs text-zinc-500">₹</span>
                          <input
                            type="number"
                            value={config.emergencyOpFee}
                            onChange={e => updateField('emergencyOpFee', parseInt(e.target.value) || 800)}
                            className="w-full pl-7 pr-3 py-2.5 rounded-xl bg-white/5 border border-white/10 font-black text-xs text-white outline-none"
                          />
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Auto-Advance Queue Switch */}
                  <div className="flex items-center justify-between p-4 rounded-2xl bg-white/5 border border-white/5">
                    <div>
                      <p className="text-xs font-black uppercase text-zinc-200">Auto-Advance Active Tokens</p>
                      <p className="text-[9px] text-zinc-500 mt-0.5">Automatically mark tokens Live/Completed upon doctor consultation handshake</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => updateField('autoAdvanceQueue', !config.autoAdvanceQueue)}
                      className={`w-12 h-6 rounded-full relative transition-all duration-300 ${
                        config.autoAdvanceQueue ? 'bg-emerald-600 shadow-md shadow-emerald-600/30' : 'bg-zinc-800'
                      }`}
                    >
                      <div className={`w-4 h-4 rounded-full bg-white absolute top-1 transition-all ${
                        config.autoAdvanceQueue ? 'right-1' : 'left-1'
                      }`}></div>
                    </button>
                  </div>
                </div>
              </div>

              {/* CARD 2: Financial & Payment Gateway Configuration */}
              <div className={`p-8 rounded-[36px] border shadow-xl space-y-6 transition-all duration-500 ${
                theme === 'dark' ? 'bg-[#0A0A0B] border-white/5 shadow-2xl' : 'bg-white border-slate-100 shadow-sm'
              }`}>
                <div className="flex items-center justify-between pb-3 border-b border-white/5">
                  <h3 className={`text-xs font-black uppercase tracking-[0.2em] flex items-center gap-2.5 ${theme === 'dark' ? 'text-white' : 'text-slate-800'}`}>
                    <IndianRupee size={18} className="text-blue-500" />
                    <span>Institutional Payment Gateway</span>
                  </h3>
                  <span className="text-[9px] font-black uppercase text-blue-400 bg-blue-500/10 px-3 py-1 rounded-full border border-blue-500/20">
                    UPI & Reconciliation
                  </span>
                </div>

                <div className="space-y-5">
                  <div className="space-y-2 text-left">
                    <div className="flex items-center justify-between">
                      <label className="text-[9px] font-black text-zinc-400 uppercase tracking-wider flex items-center gap-1.5">
                        Hospital Virtual Payment Address (UPI VPA / QR ID)
                      </label>
                      <span className="inline-flex items-center gap-1 text-[8px] font-black uppercase tracking-wider text-amber-400 bg-amber-500/10 px-2.5 py-1 rounded-full border border-amber-500/20">
                        <Lock size={10} /> Locked Banking Parameter
                      </span>
                    </div>

                    <div className={`p-4 rounded-2xl border flex items-center justify-between transition-all ${
                      theme === 'dark' ? 'bg-white/[0.03] border-white/10' : 'bg-slate-50 border-slate-200'
                    }`}>
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-blue-600/10 border border-blue-500/20 flex items-center justify-center text-blue-400">
                          <IndianRupee size={18} />
                        </div>
                        <div>
                          <p className="text-[8px] font-black text-zinc-500 uppercase tracking-widest">Central Institutional VPA</p>
                          <p className={`text-base font-mono font-black tracking-wider select-all mt-0.5 ${
                            theme === 'dark' ? 'text-white' : 'text-slate-800'
                          }`}>
                            {config.upiVpa || 'mediconsult@icici'}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="px-3 py-1.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-[9px] font-black uppercase tracking-wider flex items-center gap-1.5">
                          <CheckCircle2 size={12} /> Verified Gateway
                        </span>
                      </div>
                    </div>
                    <p className="text-[9px] text-zinc-500 flex items-center gap-1.5">
                      <Lock size={11} className="text-amber-500 shrink-0" />
                      <span>Immutable institutional parameter: Locked for all users and admins to prevent unauthorized revenue diversion.</span>
                    </p>
                  </div>

                  {/* Mandatory Payment Screenshot Switch */}
                  <div className="flex items-center justify-between p-4 rounded-2xl bg-white/5 border border-white/5">
                    <div>
                      <p className="text-xs font-black uppercase text-zinc-200">Mandatory Screenshot Verification</p>
                      <p className="text-[9px] text-zinc-500 mt-0.5">Require patient to attach UPI transaction receipt before token approval</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => updateField('requirePaymentProof', !config.requirePaymentProof)}
                      className={`w-12 h-6 rounded-full relative transition-all duration-300 ${
                        config.requirePaymentProof ? 'bg-blue-600 shadow-md shadow-blue-600/30' : 'bg-zinc-800'
                      }`}
                    >
                      <div className={`w-4 h-4 rounded-full bg-white absolute top-1 transition-all ${
                        config.requirePaymentProof ? 'right-1' : 'left-1'
                      }`}></div>
                    </button>
                  </div>

                  {/* Auto Dispatch Meeting Notification Switch */}
                  <div className="flex items-center justify-between p-4 rounded-2xl bg-white/5 border border-white/5">
                    <div>
                      <p className="text-xs font-black uppercase text-zinc-200">Auto-Dispatch Schedule on Approval</p>
                      <p className="text-[9px] text-zinc-500 mt-0.5">Automatically send chat notification and SMS with room code upon verifying payment</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => updateField('autoDispatchVerificationDetails', !config.autoDispatchVerificationDetails)}
                      className={`w-12 h-6 rounded-full relative transition-all duration-300 ${
                        config.autoDispatchVerificationDetails ? 'bg-blue-600 shadow-md shadow-blue-600/30' : 'bg-zinc-800'
                      }`}
                    >
                      <div className={`w-4 h-4 rounded-full bg-white absolute top-1 transition-all ${
                        config.autoDispatchVerificationDetails ? 'right-1' : 'left-1'
                      }`}></div>
                    </button>
                  </div>
                </div>
              </div>

              {/* CARD 3: Security & Session Architecture */}
              <div className={`p-8 rounded-[36px] border shadow-xl space-y-6 transition-all duration-500 ${
                theme === 'dark' ? 'bg-[#0A0A0B] border-white/5 shadow-2xl' : 'bg-white border-slate-100 shadow-sm'
              }`}>
                <div className="flex items-center justify-between pb-3 border-b border-white/5">
                  <h3 className={`text-xs font-black uppercase tracking-[0.2em] flex items-center gap-2.5 ${theme === 'dark' ? 'text-white' : 'text-slate-800'}`}>
                    <ShieldCheck size={18} className="text-purple-500" />
                    <span>Security & Session Enforcement</span>
                  </h3>
                  <span className="text-[9px] font-black uppercase text-purple-400 bg-purple-500/10 px-3 py-1 rounded-full border border-purple-500/20">
                    HIPAA Protocol
                  </span>
                </div>

                <div className="space-y-5">
                  {/* Single Active Session Toggle */}
                  <div className="flex items-center justify-between p-4 rounded-2xl bg-white/5 border border-white/5">
                    <div>
                      <p className="text-xs font-black uppercase text-zinc-200">Single Active Device Session</p>
                      <p className="text-[9px] text-zinc-500 mt-0.5">Strictly limits each doctor, patient, and admin to 1 active concurrent device session</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => updateField('singleSessionEnforcement', !config.singleSessionEnforcement)}
                      className={`w-12 h-6 rounded-full relative transition-all duration-300 ${
                        config.singleSessionEnforcement ? 'bg-purple-600 shadow-md shadow-purple-600/30' : 'bg-zinc-800'
                      }`}
                    >
                      <div className={`w-4 h-4 rounded-full bg-white absolute top-1 transition-all ${
                        config.singleSessionEnforcement ? 'right-1' : 'left-1'
                      }`}></div>
                    </button>
                  </div>

                  <div className="space-y-1.5 text-left">
                    <label className="text-[9px] font-black text-zinc-400 uppercase tracking-wider">
                      Inactivity Session Timeout (Minutes)
                    </label>
                    <input
                      type="number"
                      min="15"
                      max="480"
                      value={config.sessionTimeoutMinutes}
                      onChange={e => updateField('sessionTimeoutMinutes', parseInt(e.target.value) || 60)}
                      className={`w-full p-3.5 rounded-2xl border font-black text-sm outline-none transition-all ${
                        theme === 'dark' ? 'bg-white/5 border-white/10 text-white focus:border-purple-500' : 'bg-slate-50 border-slate-200 text-slate-800'
                      }`}
                    />
                  </div>

                  {/* Maintenance Mode Toggle */}
                  <div className={`p-4 rounded-2xl border transition-all ${
                    config.maintenanceMode ? 'bg-rose-500/10 border-rose-500/30 text-rose-300' : 'bg-white/5 border-white/5 text-zinc-400'
                  }`}>
                    <div className="flex items-center justify-between mb-2">
                      <div>
                        <p className="text-xs font-black uppercase tracking-wider text-rose-400">Institutional Maintenance Node</p>
                        <p className="text-[9px] text-zinc-500">Locks non-admin portal interactions during database migration or system upgrade</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => updateField('maintenanceMode', !config.maintenanceMode)}
                        className={`w-12 h-6 rounded-full relative transition-all duration-300 ${
                          config.maintenanceMode ? 'bg-rose-600 shadow-md shadow-rose-600/40' : 'bg-zinc-800'
                        }`}
                      >
                        <div className={`w-4 h-4 rounded-full bg-white absolute top-1 transition-all ${
                          config.maintenanceMode ? 'right-1' : 'left-1'
                        }`}></div>
                      </button>
                    </div>

                    {config.maintenanceMode && (
                      <div className="mt-3 pt-3 border-t border-rose-500/20 text-left">
                        <label className="text-[8px] font-black uppercase tracking-widest text-rose-400 block mb-1">
                          Patient & Doctor Notification Message
                        </label>
                        <input
                          type="text"
                          value={config.maintenanceMessage}
                          onChange={e => updateField('maintenanceMessage', e.target.value)}
                          className="w-full p-3 rounded-xl bg-black/40 border border-rose-500/30 text-xs font-bold text-white outline-none"
                        />
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* CARD 4: Local Clinical Neural Engine & Database Telemetry */}
              <div className={`p-8 rounded-[36px] border shadow-xl space-y-6 transition-all duration-500 ${
                theme === 'dark' ? 'bg-[#0A0A0B] border-white/5 shadow-2xl' : 'bg-white border-slate-100 shadow-sm'
              }`}>
                <div className="flex items-center justify-between pb-3 border-b border-white/5">
                  <h3 className={`text-xs font-black uppercase tracking-[0.2em] flex items-center gap-2.5 ${theme === 'dark' ? 'text-white' : 'text-slate-800'}`}>
                    <Server size={18} className="text-cyan-500" />
                    <span>Neural Engine & Cluster Storage</span>
                  </h3>
                  <span className="text-[9px] font-black uppercase text-cyan-400 bg-cyan-500/10 px-3 py-1 rounded-full border border-cyan-500/20">
                    Zero-Cloud Node
                  </span>
                </div>

                <div className="space-y-5">
                  {/* Engine Status Nodes */}
                  <div className="grid grid-cols-2 gap-3 text-left">
                    <div className="p-3.5 rounded-2xl bg-white/5 border border-white/5">
                      <p className="text-[8px] font-black text-zinc-500 uppercase tracking-widest">Biochemistry Engine</p>
                      <p className="text-xs font-black text-emerald-400 mt-1 flex items-center gap-1.5">
                        <CheckCircle2 size={13} /> 100% Local JSON
                      </p>
                    </div>
                    <div className="p-3.5 rounded-2xl bg-white/5 border border-white/5">
                      <p className="text-[8px] font-black text-zinc-500 uppercase tracking-widest">Bone Vision YOLO</p>
                      <p className="text-xs font-black text-emerald-400 mt-1 flex items-center gap-1.5">
                        <CheckCircle2 size={13} /> PyTorch Local
                      </p>
                    </div>
                  </div>

                  {/* Zero Cloud Enforcement Switch */}
                  <div className="flex items-center justify-between p-4 rounded-2xl bg-white/5 border border-white/5">
                    <div>
                      <p className="text-xs font-black uppercase text-zinc-200">Zero Cloud Data Leakage Policy</p>
                      <p className="text-[9px] text-zinc-500 mt-0.5">Enforces strict 0-byte transmission to external AI APIs; all inference runs strictly on-premise</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => updateField('zeroCloudEnforced', !config.zeroCloudEnforced)}
                      className={`w-12 h-6 rounded-full relative transition-all duration-300 ${
                        config.zeroCloudEnforced ? 'bg-cyan-600 shadow-md shadow-cyan-600/30' : 'bg-zinc-800'
                      }`}
                    >
                      <div className={`w-4 h-4 rounded-full bg-white absolute top-1 transition-all ${
                        config.zeroCloudEnforced ? 'right-1' : 'left-1'
                      }`}></div>
                    </button>
                  </div>

                  {/* Cluster Backup Trigger */}
                  <div className="p-4 rounded-2xl bg-white/[0.02] border border-white/5 flex items-center justify-between">
                    <div>
                      <p className="text-xs font-black uppercase text-zinc-200">Clinical Cluster Backup</p>
                      <p className="text-[9px] text-zinc-500 mt-0.5">
                        {config.lastBackupTimestamp
                          ? `Last Synchronized: ${new Date(config.lastBackupTimestamp).toLocaleString()}`
                          : 'Snapshot status: In sync with primary replica'}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={handleBackup}
                      disabled={backingUp}
                      className="px-5 py-2.5 rounded-xl bg-cyan-600/10 hover:bg-cyan-600 text-cyan-400 hover:text-white border border-cyan-500/20 text-[9px] font-black uppercase tracking-wider transition-all flex items-center gap-2 disabled:opacity-50"
                    >
                      {backingUp ? <Loader2 size={13} className="animate-spin" /> : <HardDrive size={13} />}
                      <span>{backingUp ? 'Archiving...' : 'Trigger Backup'}</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* CARD 5: Navigation & Interface Topology */}
              <div className={`p-8 rounded-[36px] border shadow-xl space-y-6 transition-all duration-500 ${
                theme === 'dark' ? 'bg-[#0A0A0B] border-white/5 shadow-2xl' : 'bg-white border-slate-100 shadow-sm'
              }`}>
                <div className="flex items-center justify-between pb-3 border-b border-white/5">
                  <h3 className={`text-xs font-black uppercase tracking-[0.2em] flex items-center gap-2.5 ${theme === 'dark' ? 'text-white' : 'text-slate-800'}`}>
                    <Monitor size={18} className="text-blue-500" />
                    <span>Interface & Navigation Topology</span>
                  </h3>
                </div>

                <div className="space-y-4">
                  <p className="text-[10px] font-black uppercase tracking-widest text-zinc-400">Default Navigation Mode</p>
                  <div className="grid grid-cols-2 gap-4">
                    {[
                      { id: 'sidebar', label: 'Sidebar Node', desc: 'Full institutional collapsible desktop sidebar' },
                      { id: 'dock', label: 'Neural Dock', desc: 'Floating bottom micro-dock for compact workflows' }
                    ].map(opt => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          setNavigationType(opt.id);
                          toast.success(`Navigation Mode Set: ${opt.label}`);
                        }}
                        className={`p-4 rounded-2xl border text-left transition-all ${
                          navigationType === opt.id
                            ? 'bg-blue-600/10 border-blue-500 text-white shadow-lg shadow-blue-500/10'
                            : 'bg-white/5 border-white/5 text-zinc-400 hover:text-white hover:bg-white/10'
                        }`}
                      >
                        <div className="flex items-center justify-between mb-1">
                          <p className="text-xs font-black uppercase">{opt.label}</p>
                          {navigationType === opt.id && <Check size={14} className="text-blue-400" />}
                        </div>
                        <p className="text-[9px] text-zinc-500">{opt.desc}</p>
                      </button>
                    ))}
                  </div>
                </div>
              </div>

            </div>

            {/* Active Device Sessions Manager */}
            <div className="pt-4">
              <DeviceSessionsManager isDarkMode={theme === 'dark'} />
            </div>

            {/* Sticky Save Bar */}
            <div className={`p-6 rounded-[32px] border backdrop-blur-2xl flex flex-col sm:flex-row items-center justify-between gap-4 transition-all ${
              theme === 'dark' ? 'bg-[#0A0A0B]/90 border-white/10 shadow-2xl' : 'bg-white/90 border-slate-200 shadow-xl'
            }`}>
              <div className="text-left">
                <p className="text-xs font-black uppercase tracking-wider text-white">System Core Architectural Synchronizer</p>
                <p className="text-[10px] text-zinc-500">Changes apply immediately across clinical queue nodes, payment verification pipelines, and active sessions.</p>
              </div>
              <button
                type="button"
                onClick={handleSave}
                disabled={saving}
                className="w-full sm:w-auto px-10 py-4 bg-blue-600 hover:bg-blue-500 text-white rounded-2xl font-black text-xs uppercase tracking-widest shadow-xl shadow-blue-600/30 flex items-center justify-center gap-3 transition-all active:scale-95 disabled:opacity-50"
              >
                {saving ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
                <span>{saving ? 'Synchronizing Cluster...' : 'Save Core Configurations'}</span>
              </button>
            </div>

          </div>
        </main>
      </div>
    </div>
  );
};

export default SystemSettings;
