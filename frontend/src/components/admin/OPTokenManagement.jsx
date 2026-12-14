import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import Navbar from '../common/Navbar';
import Sidebar from '../common/Sidebar';
import Footer from '../common/Footer';
import {
  Ticket, Search as SearchIcon, Filter, Clock, User, Stethoscope,
  AlertTriangle, CheckCircle, X, Loader2, Plus, ArrowRight, ChevronLeft,
  Calendar, Eye, Video, Check, Copy, ExternalLink, RefreshCw, Activity,
  Phone, AlertCircle
} from 'lucide-react';
import useStore from '../../store/useStore';
import { toast } from 'react-hot-toast';
import api from '../../utils/api';
import { motion, AnimatePresence } from 'framer-motion';

const OPTokenManagement = () => {
  const { theme } = useStore();
  const navigate = useNavigate();
  const [tokens, setTokens] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [selectedToken, setSelectedToken] = useState(null);
  const [generating, setGenerating] = useState(false);
  const [doctors, setDoctors] = useState([]);
  const [search, setSearch] = useState('');
  const [dateFilter, setDateFilter] = useState('all'); // 'all', 'today', 'yesterday', 'past', 'upcoming'
  const [statusFilter, setStatusFilter] = useState('all');
  const [urgencyFilter, setUrgencyFilter] = useState('all');
  const [copiedId, setCopiedId] = useState(false);

  const [formData, setFormData] = useState({
    patientId: '',
    doctorId: '',
    department: 'General Medicine',
    consultationType: 'In-person',
    isEmergency: false,
    problemDescription: ''
  });

  useEffect(() => {
    fetchTokens();
    fetchDoctors();
  }, []);

  const fetchTokens = async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/appointments/global-queue');
      setTokens(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error("[QUEUE_FETCH_ERROR]:", err);
      toast.error(`Failed to sync global queue: ${err.response?.data?.message || err.message}`);
    } finally {
      setLoading(false);
    }
  };

  const fetchDoctors = async () => {
    try {
      const { data } = await api.get('/admin/doctors');
      setDoctors(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error(err);
    }
  };

  const handleGenerate = async (e) => {
    e.preventDefault();
    if (!formData.patientId || !formData.doctorId) return toast.error("Missing mandatory fields");

    setGenerating(true);
    try {
      const { data } = await api.post('/appointments/generate-manual', formData);
      if (data.success) {
        toast.success(data.message);
        setShowModal(false);
        fetchTokens();
        setFormData({
          patientId: '',
          doctorId: '',
          department: 'General Medicine',
          consultationType: 'In-person',
          isEmergency: false,
          problemDescription: ''
        });
      }
    } catch (err) {
      toast.error(err.response?.data?.message || "Token generation failure");
    } finally {
      setGenerating(false);
    }
  };

  const handleQuickStatus = async (appointmentId, newStatus) => {
    try {
      if (newStatus === 'Live') {
        await api.put(`/appointments/start-session/${appointmentId}`);
      } else if (newStatus === 'Completed') {
        await api.put(`/appointments/end-session/${appointmentId}`);
      } else if (newStatus === 'Accepted') {
        await api.put(`/appointments/accept/${appointmentId}`);
      }
      toast.success(`Token protocol transitioned to ${newStatus}`);
      fetchTokens();
      if (selectedToken && selectedToken._id === appointmentId) {
        setSelectedToken(prev => ({ ...prev, status: newStatus }));
      }
    } catch (err) {
      toast.error("Protocol state update failed");
    }
  };

  // Safe date helper for local comparison
  const normalizeDate = (d) => {
    if (!d) return '';
    const dateObj = new Date(d);
    if (isNaN(dateObj.getTime())) return '';
    const y = dateObj.getFullYear();
    const m = String(dateObj.getMonth() + 1).padStart(2, '0');
    const day = String(dateObj.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  };

  const getCategory = (dateVal) => {
    const dStr = normalizeDate(dateVal);
    if (!dStr) return 'past';

    const now = new Date();
    const todayStr = normalizeDate(now);

    const yest = new Date();
    yest.setDate(yest.getDate() - 1);
    const yestStr = normalizeDate(yest);

    if (dStr === todayStr) return 'today';
    if (dStr === yestStr) return 'yesterday';
    if (dStr < todayStr) return 'past';
    return 'upcoming';
  };

  // Filtered Tokens by Date Category, Status, Urgency, and Search
  const filteredTokens = useMemo(() => {
    return tokens.filter((t) => {
      // 1. Date Filter
      if (dateFilter !== 'all') {
        const cat = getCategory(t.date);
        if (cat !== dateFilter) return false;
      }

      // 2. Status Filter
      if (statusFilter !== 'all' && t.status !== statusFilter) {
        return false;
      }

      // 3. Urgency Filter
      if (urgencyFilter === 'emergency' && !t.isEmergency) return false;
      if (urgencyFilter === 'priority' && (t.status !== 'Live' || t.isEmergency)) return false;
      if (urgencyFilter === 'normal' && (t.isEmergency || t.status === 'Live')) return false;

      // 4. Search Filter
      if (search.trim()) {
        const s = search.toLowerCase().trim();
        const tokenNum = String(t.tokenNumber || '');
        const padTok = tokenNum.padStart(3, '0');
        const matchesPatient = (t.patientName || '').toLowerCase().includes(s);
        const matchesId = (t.patientId || '').toLowerCase().includes(s);
        const matchesDoctor = (t.doctorName || '').toLowerCase().includes(s);
        const matchesSpecialization = (t.specialization || '').toLowerCase().includes(s);
        const matchesApptId = (t.appointmentId || '').toLowerCase().includes(s);
        const matchesToken = tokenNum.includes(s) || padTok.includes(s) || `#${padTok}`.includes(s);
        return matchesPatient || matchesId || matchesDoctor || matchesSpecialization || matchesApptId || matchesToken;
      }

      return true;
    });
  }, [tokens, dateFilter, statusFilter, urgencyFilter, search]);

  // Tab counters
  const tabCounts = useMemo(() => {
    return {
      all: tokens.length,
      today: tokens.filter(t => getCategory(t.date) === 'today').length,
      yesterday: tokens.filter(t => getCategory(t.date) === 'yesterday').length,
      past: tokens.filter(t => getCategory(t.date) === 'past').length,
      upcoming: tokens.filter(t => getCategory(t.date) === 'upcoming').length
    };
  }, [tokens]);

  const stats = {
    todayOps: tabCounts.today,
    waiting: tokens.filter(t => t.status === 'Pending').length,
    emergency: tokens.filter(t => t.isEmergency).length,
    completed: tokens.filter(t => t.status === 'Completed').length
  };

  const copyToClipboard = (text) => {
    if (!text) return;
    navigator.clipboard.writeText(text);
    setCopiedId(true);
    toast.success("Room Code copied to clipboard");
    setTimeout(() => setCopiedId(false), 2000);
  };

  return (
    <div className={`flex min-h-screen transition-colors duration-500 text-left ${theme === 'dark' ? 'bg-[#050505] text-zinc-300' : 'bg-[#F8FAFC] text-slate-600'} pb-24`}>
      <Sidebar role="admin" />
      <div className="flex-1 flex flex-col overflow-hidden relative">
        <Navbar />
        <main className="flex-1 overflow-y-auto p-6 space-y-8 custom-scrollbar relative z-10">

          {/* Header */}
          <header className="flex flex-col sm:flex-row justify-between items-start sm:items-end gap-6">
            <div className="text-left px-2">
              <div className="flex items-center gap-2 mb-1">
                <span className="w-2 h-2 rounded-full bg-blue-500 animate-pulse"></span>
                <p className="text-[10px] font-black text-blue-500 uppercase tracking-[0.4em]">Clinic Terminal</p>
              </div>
              <h1 className={`text-3xl lg:text-4xl font-black uppercase tracking-tight ${theme === 'dark' ? 'text-white' : 'text-slate-800'}`}>
                OP Token Management
              </h1>
              <p className="text-zinc-500 font-bold uppercase text-[10px] tracking-widest mt-1">
                Real-time monitoring of outpatient flow, urgency triage & clinical scheduling
              </p>
            </div>
            <div className="flex items-center gap-3">
              <button
                onClick={fetchTokens}
                className={`border px-5 py-3.5 rounded-2xl font-black text-[10px] uppercase tracking-widest flex items-center gap-2 transition-all ${
                  theme === 'dark' ? 'bg-white/5 border-white/10 text-zinc-400 hover:text-white' : 'bg-white border-slate-200 text-slate-700'
                }`}
                title="Sync Token Queue"
              >
                <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
                <span>Refresh Queue</span>
              </button>
              <button
                onClick={() => setShowModal(true)}
                className="bg-blue-600 text-white px-8 py-3.5 rounded-2xl font-black text-xs uppercase tracking-widest shadow-2xl shadow-blue-500/30 flex items-center gap-3 hover:bg-blue-500 transition-all active:scale-95"
              >
                <Plus size={18} strokeWidth={3} />
                <span>Generate Token</span>
              </button>
            </div>
          </header>

          {/* Stat Cards */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
            {[
              { label: "Today's OPs", val: stats.todayOps, icon: Calendar, color: 'text-blue-500', bg: 'bg-blue-500/10' },
              { label: 'Waiting in Queue', val: stats.waiting, icon: Clock, color: 'text-amber-500', bg: 'bg-amber-500/10' },
              { label: 'Emergency Protocol', val: stats.emergency, icon: AlertTriangle, color: 'text-rose-500', bg: 'bg-rose-500/10' },
              { label: 'Completed Today / Past', val: stats.completed, icon: CheckCircle, color: 'text-emerald-500', bg: 'bg-emerald-500/10' },
            ].map((stat, i) => (
              <div
                key={i}
                className={`p-6 rounded-[32px] border transition-all duration-500 ${
                  theme === 'dark' ? 'bg-[#0E0E12]/90 border-white/5 shadow-2xl shadow-black/50' : 'bg-white border-slate-100 shadow-sm'
                }`}
              >
                <div className="flex items-center gap-5">
                  <div className={`w-14 h-14 rounded-2xl flex items-center justify-center transition-all ${theme === 'dark' ? 'bg-white/5 border border-white/5' : stat.bg} ${stat.color}`}>
                    <stat.icon size={26} />
                  </div>
                  <div className="text-left">
                    <p className="text-[9px] font-black text-slate-500 uppercase tracking-widest leading-none mb-1.5">{stat.label}</p>
                    <h3 className={`text-2xl font-black ${theme === 'dark' ? 'text-white' : 'text-slate-800'}`}>{stat.val}</h3>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Date Category Filter Tabs: All, Today, Yesterday, Past, Upcoming */}
          <div className="flex flex-wrap items-center gap-2 pb-2">
            {[
              { id: 'all', label: 'All OP Tokens', count: tabCounts.all },
              { id: 'today', label: "Today's OPs", count: tabCounts.today },
              { id: 'yesterday', label: "Yesterday's OPs", count: tabCounts.yesterday },
              { id: 'past', label: "Past OPs", count: tabCounts.past },
              { id: 'upcoming', label: "Upcoming OPs", count: tabCounts.upcoming }
            ].map((tab) => {
              const isActive = dateFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setDateFilter(tab.id)}
                  className={`px-5 py-2.5 rounded-2xl text-[10px] font-black uppercase tracking-wider flex items-center gap-2.5 transition-all ${
                    isActive
                      ? 'bg-blue-600 text-white shadow-lg shadow-blue-600/30'
                      : theme === 'dark'
                      ? 'bg-white/5 text-zinc-400 hover:bg-white/10 hover:text-white border border-white/5'
                      : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200 shadow-sm'
                  }`}
                >
                  <span>{tab.label}</span>
                  <span className={`px-2 py-0.5 rounded-full text-[9px] font-black ${
                    isActive ? 'bg-white/20 text-white' : 'bg-white/10 text-zinc-500'
                  }`}>
                    {tab.count}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Search Bar & Secondary Dropdown Filters */}
          <div className={`p-4 rounded-[32px] border backdrop-blur-3xl flex flex-col md:flex-row gap-4 transition-all duration-500 ${
            theme === 'dark' ? 'bg-[#0E0E12]/90 border-white/5 shadow-2xl' : 'bg-white border-slate-100 shadow-sm'
          }`}>
            <div className="relative flex-1">
              <SearchIcon className="absolute left-6 top-1/2 -translate-y-1/2 text-zinc-500" size={18} />
              <input
                type="text"
                placeholder="SEARCH PATIENT NAME, PATIENT ID, TOKEN NUMBER (#001), SPECIALIST..."
                className={`w-full pl-14 pr-6 py-4 rounded-2xl border outline-none font-black text-xs uppercase tracking-wider transition-all ${
                  theme === 'dark'
                    ? 'bg-zinc-950/80 border-white/10 text-white placeholder:text-zinc-600 focus:bg-white/5 focus:border-blue-500/40'
                    : 'bg-slate-50 border-slate-200 text-slate-800 placeholder:text-slate-400'
                }`}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>

            <div className="flex flex-wrap items-center gap-3">
              {/* Status Selector */}
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className={`px-4 py-3.5 rounded-2xl text-[10px] font-black uppercase tracking-wider outline-none border transition-all ${
                  theme === 'dark'
                    ? 'bg-zinc-900 border-white/10 text-white'
                    : 'bg-white border-slate-200 text-slate-800'
                }`}
              >
                <option value="all">All Statuses</option>
                <option value="Pending">Pending</option>
                <option value="Accepted">Accepted</option>
                <option value="Live">Live Priority</option>
                <option value="Completed">Completed</option>
                <option value="Cancelled">Cancelled</option>
              </select>

              {/* Urgency Selector */}
              <select
                value={urgencyFilter}
                onChange={(e) => setUrgencyFilter(e.target.value)}
                className={`px-4 py-3.5 rounded-2xl text-[10px] font-black uppercase tracking-wider outline-none border transition-all ${
                  theme === 'dark'
                    ? 'bg-zinc-900 border-white/10 text-white'
                    : 'bg-white border-slate-200 text-slate-800'
                }`}
              >
                <option value="all">All Urgencies</option>
                <option value="emergency">Emergency Only</option>
                <option value="priority">Priority (Live)</option>
                <option value="normal">Normal</option>
              </select>
            </div>
          </div>

          {/* Active Search / Filter Banner */}
          {(search || dateFilter !== 'all' || statusFilter !== 'all' || urgencyFilter !== 'all') && (
            <div className="flex items-center justify-between p-3.5 rounded-2xl bg-blue-500/10 border border-blue-500/20 text-xs font-bold text-blue-400">
              <span className="flex items-center gap-2">
                <Filter size={14} /> Showing: <strong className="text-white uppercase">{dateFilter !== 'all' ? dateFilter.toUpperCase() : 'ALL DATES'}</strong> • <strong className="text-white uppercase">{filteredTokens.length} record{filteredTokens.length === 1 ? '' : 's'} found</strong>
              </span>
              <button
                onClick={() => {
                  setSearch('');
                  setDateFilter('all');
                  setStatusFilter('all');
                  setUrgencyFilter('all');
                }}
                className="text-[10px] font-black uppercase tracking-wider text-rose-400 hover:text-rose-300 underline"
              >
                Reset All Filters
              </button>
            </div>
          )}

          {/* OP Tokens Table */}
          <div className={`rounded-[44px] border shadow-2xl overflow-hidden transition-all duration-500 ${
            theme === 'dark' ? 'bg-[#0E0E12]/90 border-white/5' : 'bg-white border-slate-100'
          }`}>
            <div className={`p-6 sm:p-8 border-b flex justify-between items-center ${
              theme === 'dark' ? 'bg-white/5 border-white/5' : 'bg-slate-50/50 border-slate-100'
            }`}>
              <h3 className={`font-black text-xs sm:text-sm uppercase tracking-[0.2em] ${theme === 'dark' ? 'text-white' : 'text-slate-800'}`}>
                OP Token Registry Ledger
              </h3>
              <span className="text-[10px] font-black uppercase tracking-wider text-blue-500">
                {filteredTokens.length} Synchronized OP Tokens
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead className={`text-[10px] font-black uppercase tracking-[0.25em] ${
                  theme === 'dark' ? 'bg-white/5 text-zinc-500' : 'bg-slate-50/50 text-gray-400'
                }`}>
                  <tr>
                    <th className="px-8 py-5">Token node</th>
                    <th className="px-8 py-5">Identity</th>
                    <th className="px-8 py-5">Specialist Node</th>
                    <th className="px-8 py-5 text-center">Urgency Index</th>
                    <th className="px-8 py-5 text-center">Protocol Status</th>
                    <th className="px-8 py-5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className={`divide-y text-sm font-bold ${
                  theme === 'dark' ? 'divide-white/5 text-zinc-300' : 'divide-slate-50 text-gray-700'
                }`}>
                  {loading ? (
                    <tr>
                      <td colSpan="6" className="py-24 text-center">
                        <Loader2 className="animate-spin mx-auto text-blue-500 mb-3" size={36} />
                        <p className="text-[10px] font-black uppercase tracking-[0.4em] text-zinc-500">Syncing Token Queue...</p>
                      </td>
                    </tr>
                  ) : filteredTokens.length === 0 ? (
                    <tr>
                      <td colSpan="6" className="py-24 text-center space-y-3">
                        <Ticket size={48} className="mx-auto text-zinc-600/40" />
                        <p className="text-sm font-black uppercase tracking-widest text-zinc-400">No OP Tokens in this category</p>
                        <p className="text-xs text-zinc-500 max-w-sm mx-auto">
                          Try switching to another date filter (Today, Yesterday, Past, Upcoming) or generate a new OP token.
                        </p>
                      </td>
                    </tr>
                  ) : (
                    filteredTokens.map((t) => {
                      const tokenNum = String(t.tokenNumber || 1).padStart(3, '0');
                      const opDateStr = new Date(t.date).toLocaleDateString();

                      return (
                        <tr
                          key={t._id}
                          className={`transition-all ${theme === 'dark' ? 'hover:bg-white/5' : 'hover:bg-slate-50/50'} ${
                            t.isEmergency && theme !== 'dark' ? 'bg-rose-50/30' : ''
                          }`}
                        >
                          {/* 1. Token Node */}
                          <td className="px-8 py-6">
                            <div className="flex flex-col items-start gap-1">
                              <span className={`px-3.5 py-1.5 rounded-xl font-black text-sm font-mono border ${
                                theme === 'dark'
                                  ? 'bg-blue-500/10 border-blue-500/20 text-blue-400 shadow-inner'
                                  : 'bg-blue-50 border-blue-100 text-blue-600'
                              }`}>
                                #{tokenNum}
                              </span>
                              <span className="text-[8px] font-black uppercase tracking-wider text-zinc-500 mt-0.5">
                                {t.consultationType || 'In-person'} OP
                              </span>
                            </div>
                          </td>

                          {/* 2. Identity */}
                          <td className="px-8 py-6">
                            <div
                              className="flex items-center gap-4 cursor-pointer group"
                              onClick={() => setSelectedToken(t)}
                            >
                              <div className={`w-11 h-11 rounded-2xl flex items-center justify-center text-blue-500 text-sm font-black border transition-all ${
                                theme === 'dark' ? 'bg-zinc-900 border-white/5 shadow-lg' : 'bg-blue-50 border-blue-100 shadow-inner'
                              }`}>
                                {t.patientName?.charAt(0) || 'P'}
                              </div>
                              <div className="text-left">
                                <p className={`text-sm font-black uppercase tracking-tight transition-colors group-hover:text-blue-500 ${
                                  theme === 'dark' ? 'text-white' : 'text-slate-800'
                                }`}>
                                  {t.patientName}
                                </p>
                                <p className="text-[9px] font-bold text-zinc-500 uppercase tracking-widest mt-0.5">
                                  ID: {t.patientId} • #{t.appointmentId}
                                </p>
                              </div>
                            </div>
                          </td>

                          {/* 3. Specialist Node */}
                          <td className="px-8 py-6 text-left">
                            <div className="flex flex-col">
                              <span className="text-[9px] font-black uppercase tracking-widest text-zinc-500">
                                {t.specialization || 'General OPD'}
                              </span>
                              <p className="text-xs font-black uppercase text-blue-400 mt-0.5">
                                DR. {t.doctorName}
                              </p>
                              <span className="text-[8px] font-bold text-zinc-500 uppercase tracking-wider mt-0.5">
                                {opDateStr} • {t.time || '09:00 AM'}
                              </span>
                            </div>
                          </td>

                          {/* 4. Urgency Index */}
                          <td className="px-8 py-6 text-center">
                            <span className={`px-3 py-1.5 rounded-xl text-[9px] uppercase font-black tracking-widest inline-flex items-center gap-1.5 border ${
                              t.isEmergency
                                ? 'bg-rose-500/15 text-rose-400 border-rose-500/30 animate-pulse'
                                : t.status === 'Live'
                                ? 'bg-blue-500/15 text-blue-400 border-blue-500/30'
                                : 'bg-zinc-500/10 text-zinc-400 border-zinc-500/20'
                            }`}>
                              {t.isEmergency ? (
                                <>
                                  <AlertTriangle size={11} className="text-rose-400" />
                                  <span>EMERGENCY</span>
                                </>
                              ) : t.status === 'Live' ? (
                                <>
                                  <Activity size={11} className="text-blue-400 animate-spin" />
                                  <span>PRIORITY</span>
                                </>
                              ) : (
                                <span>NORMAL</span>
                              )}
                            </span>
                          </td>

                          {/* 5. Protocol Status */}
                          <td className="px-8 py-6 text-center">
                            <span className={`px-3.5 py-1.5 rounded-xl text-[9px] font-black uppercase tracking-widest inline-flex items-center gap-1.5 border ${
                              t.status === 'Live'
                                ? 'bg-blue-500/10 text-blue-400 border-blue-500/30'
                                : t.status === 'Accepted'
                                ? 'bg-cyan-500/10 text-cyan-400 border-cyan-500/30'
                                : t.status === 'Completed'
                                ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'
                                : t.status === 'Cancelled'
                                ? 'bg-rose-500/10 text-rose-400 border-rose-500/30'
                                : 'bg-amber-500/10 text-amber-400 border-amber-500/30'
                            }`}>
                              <div className={`w-1.5 h-1.5 rounded-full ${
                                t.status === 'Live' ? 'bg-blue-400 animate-ping' :
                                t.status === 'Accepted' ? 'bg-cyan-400' :
                                t.status === 'Completed' ? 'bg-emerald-400' :
                                t.status === 'Cancelled' ? 'bg-rose-400' : 'bg-amber-400 animate-pulse'
                              }`}></div>
                              {t.status}
                            </span>
                          </td>

                          {/* 6. Action */}
                          <td className="px-8 py-6 text-right">
                            <div className="flex justify-end items-center gap-2">
                              <button
                                onClick={() => setSelectedToken(t)}
                                className="p-2.5 rounded-xl bg-white/5 hover:bg-white/10 text-zinc-400 hover:text-white border border-white/10 transition-all"
                                title="View Token Telemetry"
                              >
                                <Eye size={15} />
                              </button>

                              {t.status === 'Pending' && (
                                <button
                                  onClick={() => handleQuickStatus(t._id, 'Accepted')}
                                  className="px-3 py-2 rounded-xl bg-emerald-600/20 hover:bg-emerald-600 text-emerald-400 hover:text-white border border-emerald-500/30 text-[9px] font-black uppercase tracking-wider transition-all"
                                  title="Accept OP Token"
                                >
                                  Accept
                                </button>
                              )}

                              {t.status === 'Accepted' && (
                                <button
                                  onClick={() => handleQuickStatus(t._id, 'Live')}
                                  className="px-3 py-2 rounded-xl bg-blue-600/20 hover:bg-blue-600 text-blue-400 hover:text-white border border-blue-500/30 text-[9px] font-black uppercase tracking-wider transition-all"
                                  title="Mark OP as Live"
                                >
                                  Start Live
                                </button>
                              )}

                              {t.status === 'Live' && (
                                <button
                                  onClick={() => handleQuickStatus(t._id, 'Completed')}
                                  className="px-3 py-2 rounded-xl bg-emerald-600 text-white hover:bg-emerald-500 text-[9px] font-black uppercase tracking-wider transition-all shadow-md shadow-emerald-600/20"
                                  title="Mark as Completed"
                                >
                                  Complete
                                </button>
                              )}

                              <button
                                onClick={() => navigate(`/patient/consultation-details?id=${t._id}`)}
                                className="p-2.5 rounded-xl bg-blue-600/10 hover:bg-blue-600 text-blue-400 hover:text-white border border-blue-500/20 transition-all"
                                title="Open Consultation Arena"
                              >
                                <ExternalLink size={15} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <div className="mt-12 shrink-0">
            <Footer />
          </div>

          {/* TOKEN TELEMETRY DETAIL MODAL */}
          {selectedToken && (
            <div className="fixed inset-0 z-[2200] bg-black/85 backdrop-blur-md flex items-center justify-center p-4 sm:p-6 overflow-hidden">
              <div className={`w-full max-w-2xl rounded-[40px] border shadow-2xl transition-all duration-300 flex flex-col max-h-[90vh] ${
                theme === 'dark' ? 'bg-[#0E0E12] border-white/10' : 'bg-white border-slate-200'
              }`}>
                {/* Header */}
                <div className="p-6 sm:p-8 border-b border-white/10 flex items-center justify-between">
                  <div className="text-left">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="w-2 h-2 rounded-full bg-blue-500"></span>
                      <p className="text-[10px] font-black text-blue-500 uppercase tracking-[0.25em]">Token Telemetry Node</p>
                    </div>
                    <h3 className={`text-xl font-black uppercase tracking-tight ${theme === 'dark' ? 'text-white' : 'text-slate-800'}`}>
                      OP Token #{String(selectedToken.tokenNumber || 1).padStart(3, '0')}
                    </h3>
                    <p className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest mt-0.5">
                      Protocol: {selectedToken.appointmentId} • Date: {new Date(selectedToken.date).toLocaleDateString()}
                    </p>
                  </div>
                  <button
                    onClick={() => setSelectedToken(null)}
                    className="p-3 hover:bg-white/10 rounded-2xl transition-all text-zinc-400 hover:text-white"
                  >
                    <X size={20} />
                  </button>
                </div>

                {/* Body */}
                <div className="p-6 sm:p-8 overflow-y-auto space-y-6 custom-scrollbar text-left">
                  <div className="grid grid-cols-2 gap-4 p-5 rounded-2xl bg-white/5 border border-white/5">
                    <div>
                      <p className="text-[8px] font-black text-zinc-500 uppercase tracking-widest">Patient Name</p>
                      <p className="text-sm font-black text-white mt-0.5">{selectedToken.patientName}</p>
                    </div>
                    <div>
                      <p className="text-[8px] font-black text-zinc-500 uppercase tracking-widest">Patient ID</p>
                      <p className="text-sm font-mono font-black text-blue-400 mt-0.5">{selectedToken.patientId}</p>
                    </div>
                    <div>
                      <p className="text-[8px] font-black text-zinc-500 uppercase tracking-widest">Assigned Specialist</p>
                      <p className="text-sm font-black text-white mt-0.5">DR. {selectedToken.doctorName}</p>
                    </div>
                    <div>
                      <p className="text-[8px] font-black text-zinc-500 uppercase tracking-widest">Department</p>
                      <p className="text-sm font-bold text-zinc-300 mt-0.5">{selectedToken.specialization}</p>
                    </div>
                    <div>
                      <p className="text-[8px] font-black text-zinc-500 uppercase tracking-widest">Consultation Mode</p>
                      <p className="text-sm font-black text-white mt-0.5">{selectedToken.consultationType} OP</p>
                    </div>
                    <div>
                      <p className="text-[8px] font-black text-zinc-500 uppercase tracking-widest">Scheduled Time</p>
                      <p className="text-sm font-black text-amber-400 mt-0.5">{selectedToken.time || '09:00 AM'}</p>
                    </div>
                    <div>
                      <p className="text-[8px] font-black text-zinc-500 uppercase tracking-widest">Protocol Cost</p>
                      <p className="text-base font-black text-emerald-400 mt-0.5">₹{selectedToken.fee || 300}</p>
                    </div>
                    <div>
                      <p className="text-[8px] font-black text-zinc-500 uppercase tracking-widest">Payment Status</p>
                      <p className="text-sm font-black uppercase text-purple-400 mt-0.5">{selectedToken.paymentStatus || 'Paid'}</p>
                    </div>
                  </div>

                  {/* Room Code Card */}
                  {selectedToken.roomCode && (
                    <div className="p-4 rounded-2xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-between">
                      <div>
                        <p className="text-[8px] font-black text-blue-400 uppercase tracking-widest">Secure Meeting Room Code</p>
                        <p className="text-base font-mono font-black text-white mt-0.5">{selectedToken.roomCode}</p>
                      </div>
                      <button
                        onClick={() => copyToClipboard(selectedToken.roomCode)}
                        className="p-2.5 rounded-xl bg-blue-600/20 hover:bg-blue-600 text-blue-400 hover:text-white transition-all border border-blue-500/30"
                      >
                        {copiedId ? <Check size={16} className="text-emerald-400" /> : <Copy size={16} />}
                      </button>
                    </div>
                  )}

                  {/* Problem Description */}
                  <div className="p-4 rounded-2xl bg-white/5 border border-white/5 space-y-1">
                    <p className="text-[8px] font-black text-zinc-500 uppercase tracking-widest">Clinical Reason / Problem</p>
                    <p className="text-xs font-medium text-zinc-300 leading-relaxed">
                      {selectedToken.problemDescription || 'General outpatient consultation and evaluation.'}
                    </p>
                  </div>
                </div>

                {/* Footer Controls */}
                <div className="p-6 border-t border-white/10 flex items-center justify-between gap-3">
                  <button
                    onClick={() => setSelectedToken(null)}
                    className="px-6 py-3 rounded-xl bg-white/5 hover:bg-white/10 text-zinc-400 hover:text-white text-[10px] font-black uppercase tracking-widest transition-all"
                  >
                    Close
                  </button>
                  <button
                    onClick={() => {
                      const id = selectedToken._id;
                      setSelectedToken(null);
                      navigate(`/patient/consultation-details?id=${id}`);
                    }}
                    className="px-6 py-3 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-[10px] font-black uppercase tracking-widest shadow-lg shadow-blue-600/30 transition-all flex items-center gap-2"
                  >
                    <span>Open Consultation Details</span>
                    <ArrowRight size={14} />
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* TOKEN GENERATION MODAL */}
          <AnimatePresence>
            {showModal && (
              <div className="fixed inset-0 z-[2200] bg-black/80 backdrop-blur-2xl flex items-center justify-center p-4 sm:p-6 overflow-hidden">
                <motion.div
                  initial={{ opacity: 0, scale: 0.9, y: 20 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.9, y: 20 }}
                  className={`w-full max-w-2xl rounded-[40px] sm:rounded-[56px] border shadow-2xl transition-all duration-500 flex flex-col max-h-[85vh] ${
                    theme === 'dark' ? 'bg-[#0A0A0A] border-white/5' : 'bg-white border-slate-100'
                  }`}
                >
                  <div className={`p-8 sm:p-10 border-b flex items-center justify-between shrink-0 ${
                    theme === 'dark' ? 'bg-white/5 border-white/5' : 'bg-slate-50 border-slate-50'
                  }`}>
                    <div className="text-left px-2">
                      <h2 className={`text-2xl sm:text-3xl font-black uppercase tracking-tight ${theme === 'dark' ? 'text-white' : 'text-slate-800'}`}>
                        Generate OP Token
                      </h2>
                      <p className="text-[10px] font-black text-blue-500 uppercase tracking-[0.4em] mt-2">
                        Manual Registry Synchronization
                      </p>
                    </div>
                    <button
                      onClick={() => setShowModal(false)}
                      className={`p-4 rounded-[20px] transition-all border ${
                        theme === 'dark' ? 'bg-zinc-900 border-white/5 text-zinc-500 hover:text-white' : 'bg-white border-slate-100 text-slate-400 hover:bg-slate-50 shadow-sm'
                      }`}
                    >
                      <X size={24} strokeWidth={3} />
                    </button>
                  </div>

                  <div className="flex-1 overflow-y-auto custom-scrollbar scroll-smooth">
                    <form onSubmit={handleGenerate} className="p-8 sm:p-12 space-y-10 text-left">
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-8 sm:gap-10">
                        <div className="space-y-3">
                          <label className="text-[10px] font-black text-slate-500 uppercase tracking-[0.3em] ml-1">
                            Patient Identity (ID)
                          </label>
                          <div className="relative group">
                            <User className="absolute left-5 top-1/2 -translate-y-1/2 text-zinc-500 group-focus-within:text-blue-500 transition-colors" size={18} />
                            <input
                              required
                              className={`w-full pl-14 pr-6 py-5 rounded-3xl border outline-none font-black uppercase text-xs transition-all ${
                                theme === 'dark' ? 'bg-zinc-900 border-white/5 text-white focus:border-blue-500/50 focus:bg-white/5' : 'bg-slate-50 border-slate-100 shadow-inner'
                              }`}
                              placeholder="E.G. PAT1001"
                              value={formData.patientId}
                              onChange={e => setFormData({ ...formData, patientId: e.target.value })}
                            />
                          </div>
                        </div>

                        <div className="space-y-3">
                          <label className="text-[10px] font-black text-slate-500 uppercase tracking-[0.3em] ml-1">
                            Assigned Specialist
                          </label>
                          <div className="relative group">
                            <Stethoscope className="absolute left-5 top-1/2 -translate-y-1/2 text-zinc-500 group-focus-within:text-blue-500 transition-colors" size={18} />
                            <select
                              required
                              className={`w-full pl-14 pr-6 py-5 rounded-3xl border outline-none font-black uppercase text-xs transition-all appearance-none ${
                                theme === 'dark' ? 'bg-zinc-900 border-white/5 text-white focus:border-blue-500/50' : 'bg-slate-50 border-slate-100 shadow-inner'
                              }`}
                              value={formData.doctorId}
                              onChange={e => {
                                const doc = doctors.find(d => d.doctorId === e.target.value || d._id === e.target.value);
                                setFormData({ ...formData, doctorId: e.target.value, department: doc?.specialization || 'General Medicine' });
                              }}
                            >
                              <option value="">Select Doctor</option>
                              {doctors.map(doc => (
                                <option key={doc._id} value={doc.doctorId || doc._id}>
                                  DR. {doc.name} ({doc.specialization})
                                </option>
                              ))}
                            </select>
                          </div>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-8 sm:gap-10">
                        <div className="space-y-3">
                          <label className="text-[10px] font-black text-slate-500 uppercase tracking-[0.3em] ml-1">
                            Clinical Channel
                          </label>
                          <div className="flex gap-4">
                            {['In-person', 'Video'].map(type => (
                              <button
                                key={type}
                                type="button"
                                onClick={() => setFormData({ ...formData, consultationType: type })}
                                className={`flex-1 py-4 rounded-2xl text-[9px] font-black uppercase tracking-widest border transition-all ${
                                  formData.consultationType === type ? 'bg-blue-600 border-blue-500 text-white shadow-xl shadow-blue-500/20' : 'bg-white/5 border-white/10 text-zinc-500 hover:text-zinc-300'
                                }`}
                              >
                                {type}
                              </button>
                            ))}
                          </div>
                        </div>

                        <div className="space-y-3">
                          <label className="text-[10px] font-black text-slate-500 uppercase tracking-[0.3em] ml-1">
                            Urgency Node
                          </label>
                          <button
                            type="button"
                            onClick={() => setFormData({ ...formData, isEmergency: !formData.isEmergency })}
                            className={`w-full py-4 rounded-2xl text-[9px] font-black uppercase tracking-widest border transition-all flex items-center justify-center gap-3 ${
                              formData.isEmergency ? 'bg-rose-600 border-rose-500 text-white shadow-xl shadow-rose-500/20' : 'bg-white/5 border-white/10 text-zinc-500'
                            }`}
                          >
                            <AlertTriangle size={14} />
                            <span>{formData.isEmergency ? 'EMERGENCY PROTOCOL' : 'STANDARD PROTOCOL'}</span>
                          </button>
                        </div>
                      </div>

                      <div className="space-y-3">
                        <label className="text-[10px] font-black text-slate-500 uppercase tracking-[0.3em] ml-1">
                          Problem Description
                        </label>
                        <textarea
                          className={`w-full p-6 rounded-[32px] border outline-none font-bold text-xs min-h-[100px] transition-all ${
                            theme === 'dark' ? 'bg-zinc-900 border-white/5 text-white focus:border-blue-500/50' : 'bg-slate-50 border-slate-100 shadow-inner'
                          }`}
                          placeholder="ENTER REASON FOR VISIT..."
                          value={formData.problemDescription}
                          onChange={e => setFormData({ ...formData, problemDescription: e.target.value })}
                        />
                      </div>

                      <button
                        type="submit"
                        disabled={generating}
                        className="w-full py-6 bg-blue-600 text-white rounded-[32px] font-black text-[10px] uppercase tracking-[0.3em] shadow-2xl shadow-blue-500/40 hover:bg-blue-700 transition-all flex items-center justify-center gap-4 active:scale-95 disabled:opacity-30"
                      >
                        {generating ? <Loader2 className="animate-spin" size={20} /> : <Plus size={20} strokeWidth={3} />}
                        <span>{generating ? 'SYNCHRONIZING...' : 'INITIALIZE TOKEN SEQUENCE'}</span>
                      </button>
                    </form>
                  </div>
                </motion.div>
              </div>
            )}
          </AnimatePresence>
        </main>
      </div>
    </div>
  );
};

export default OPTokenManagement;
