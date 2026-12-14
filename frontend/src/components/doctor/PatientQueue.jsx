import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import Navbar from '../common/Navbar';
import ClinicalDatePicker from '../common/ClinicalDatePicker';
import api from '../../utils/api';
import {
  Clock, User as UserIcon, AlertCircle, CheckCircle,
  ExternalLink, Search as SearchIcon, Filter, History as HistoryIcon, Video, MessageCircle, Settings, Shield, X, Save, Edit3, Building, Building2, Stethoscope, Calendar, Loader2,
  CalendarDays, RotateCcw, CheckCircle2, ChevronRight, Sparkles
} from 'lucide-react';
import { toast } from 'react-hot-toast';

// Date Formatting & Verification Helpers
const toDateStr = (val) => {
  if (!val) return '';
  const d = new Date(val);
  if (isNaN(d.getTime())) return '';
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

const getTodayStr = () => toDateStr(new Date());

const isTodayDate = (val) => {
  return toDateStr(val) === getTodayStr();
};

const isPastDate = (val) => {
  const dStr = toDateStr(val);
  const todayStr = getTodayStr();
  return Boolean(dStr && dStr < todayStr);
};

const formatDisplayDate = (val) => {
  if (!val) return '';
  const d = new Date(val);
  if (isNaN(d.getTime())) return '';
  return d.toLocaleDateString('en-US', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric'
  });
};

const formatToken = (val) => {
  if (val === undefined || val === null || val === '') return '001';
  const num = parseInt(val, 10);
  if (isNaN(num)) return String(val).padStart(3, '0');
  return String(num).padStart(3, '0');
};

const PatientQueue = () => {
  const navigate = useNavigate();
  const [queue, setQueue] = useState([]);
  const [loading, setLoading] = useState(true);
  
  // Daily Reset & Date Filter States: 'today' (Default Daily Reset), 'past', 'calendar', 'all'
  const [tab, setTab] = useState('today');
  const [selectedDate, setSelectedDate] = useState(getTodayStr());
  const [searchQuery, setSearchQuery] = useState('');

  // Meeting Setup States
  const [showMeetingModal, setShowMeetingModal] = useState(false);
  const [selectedAppt, setSelectedAppt] = useState(null);
  const [meetingForm, setMeetingForm] = useState({
    meetingId: '',
    meetingPassword: '',
    scheduledVideoTime: ''
  });
  const [savingMeeting, setSavingMeeting] = useState(false);

  useEffect(() => {
    fetchQueue();
  }, []);

  const fetchQueue = async () => {
    try {
      setLoading(true);
      const res = await api.get('/appointments/doctor-queue');
      const onlineList = (res.data || []).map(item => ({
        ...item,
        consultationType: item.consultationType || 'VIDEO_CALL',
        isOffline: false
      }));
      setQueue(onlineList);
    } catch (err) {
      console.error('[FETCH_QUEUE_ERR]', err);
      toast.error("Failed to load clinical queue");
    } finally {
      setLoading(false);
    }
  };

  const filteredQueue = queue.filter(p => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase().trim();
    const tokenStr = formatToken(p.tokenNumber);
    const rawToken = (p.tokenNumber || '').toString();
    const dateFormatted = formatDisplayDate(p.date || p.createdAt).toLowerCase();
    return (p.patientName || '').toLowerCase().includes(q) ||
           (p.patientId || '').toLowerCase().includes(q) ||
           tokenStr.includes(q) ||
           rawToken.includes(q) ||
           dateFormatted.includes(q) ||
           (p.problemDescription || '').toLowerCase().includes(q);
  });

  // 1. Today's active queue (Daily Reset: Yesterday's OP is excluded!)
  const todayTokens = filteredQueue.filter(p => {
    const d = p.date || p.createdAt;
    const s = (p.status || '').toLowerCase();
    const isFinished = s === 'completed' || s === 'cancelled' || s === 'rejected' || s === 'finished';
    return isTodayDate(d) && !isFinished;
  });

  // 2. Past buffer (Yesterday and earlier OP, plus completed consultations)
  const pastTokens = filteredQueue.filter(p => {
    const d = p.date || p.createdAt;
    const s = (p.status || '').toLowerCase();
    const isFinished = s === 'completed' || s === 'cancelled' || s === 'rejected' || s === 'finished';
    return isPastDate(d) || isFinished;
  });

  // 3. Calendar specific date filter
  const calendarTokens = filteredQueue.filter(p => {
    const d = p.date || p.createdAt;
    return toDateStr(d) === selectedDate;
  });

  // Active display dataset based on selected filter
  const displayData = 
    tab === 'today' ? todayTokens :
    tab === 'past' ? pastTokens :
    tab === 'calendar' ? calendarTokens :
    filteredQueue;

  const handleAttend = (p) => {
    if (p.status === 'Pending') {
      return toast.error("Please accept the appointment node first");
    }
    toast.success(`Synchronizing node with ${p.patientName}`);
    navigate(`/doctor/video-consult?roomCode=${p._id}&appointmentId=${p._id}&patientId=${p.patientId}&patientName=${p.patientName}`);
  };

  const handleAccept = async (id) => {
    try {
      await api.put(`/appointments/accept/${id}`);
      toast.success("Consultation Link Authorized");
      fetchQueue();
    } catch (err) {
      toast.error("Authorization failed");
    }
  };

  const openMeetingSetup = (p) => {
    setSelectedAppt(p);
    setMeetingForm({
      meetingId: p.meetingId || `MC-${Math.random().toString(36).substring(2, 8).toUpperCase()}`,
      meetingPassword: p.meetingPassword || Math.random().toString(36).substring(2, 8).toUpperCase(),
      scheduledVideoTime: p.scheduledVideoTime || p.time
    });
    setShowMeetingModal(true);
  };

  const handleSaveMeeting = async (e) => {
    e.preventDefault();
    setSavingMeeting(true);
    try {
      await api.put(`/appointments/video-meeting/${selectedAppt._id}`, meetingForm);
      toast.success("Meeting Node Configured");
      setShowMeetingModal(false);
      fetchQueue();
    } catch (err) {
      toast.error("Failed to sync meeting node");
    } finally {
      setSavingMeeting(false);
    }
  };

  const handleToggleMeetingReady = async (id, currentReady) => {
    try {
      await api.put(`/appointments/toggle-meeting-ready/${id}`, { isMeetingReady: !currentReady });
      toast.success(!currentReady ? "Clinical Arena Ready" : "Clinical Arena Offline");
      fetchQueue();
    } catch (err) {
      toast.error("Handshake Failed");
    }
  };

  return (
    <div className="flex min-h-screen bg-[#050505] text-zinc-300 text-left neural-grid pb-24">
      <div className="flex-1 flex flex-col overflow-hidden relative">
        <Navbar />
        
        <main className="p-8 lg:p-10 overflow-y-auto custom-scrollbar relative z-10">
          <header className="mb-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div>
              <div className="flex items-center gap-2.5 mb-1">
                <h1 className="text-3xl font-black text-white uppercase tracking-tight">Clinical OP Queue</h1>
                <span className="px-2.5 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider bg-blue-500/10 text-blue-400 border border-blue-500/20">
                  Daily Reset
                </span>
              </div>
              <p className="text-zinc-500 uppercase text-[10px] font-black tracking-widest">
                Daily Reset Active • Only Today's OP Shown in Live Queue • Yesterday's OP in Past Buffer
              </p>
            </div>

            {/* Filter Tabs & Calendar Filter Controls */}
            <div className="flex items-center gap-3 flex-wrap">
              {/* Quick Filter Tabs */}
              <div className="flex bg-white/5 p-1.5 rounded-2xl border border-white/5 gap-1.5 flex-wrap">
                <button
                  onClick={() => setTab('today')}
                  className={`px-5 py-2.5 rounded-xl font-black text-[10px] uppercase tracking-widest transition-all flex items-center gap-1.5 ${
                    tab === 'today'
                      ? 'bg-blue-600 text-white shadow-lg shadow-blue-500/20'
                      : 'text-zinc-500 hover:text-zinc-300'
                  }`}
                >
                  <span className={`w-1.5 h-1.5 rounded-full ${tab === 'today' ? 'bg-white animate-pulse' : 'bg-emerald-400'}`}></span>
                  Today's OP ({todayTokens.length})
                </button>
                <button
                  onClick={() => setTab('past')}
                  className={`px-5 py-2.5 rounded-xl font-black text-[10px] uppercase tracking-widest transition-all flex items-center gap-1.5 ${
                    tab === 'past'
                      ? 'bg-blue-600 text-white shadow-lg shadow-blue-500/20'
                      : 'text-zinc-500 hover:text-zinc-300'
                  }`}
                >
                  <HistoryIcon size={12} />
                  Past OP ({pastTokens.length})
                </button>
                <button
                  onClick={() => setTab('all')}
                  className={`px-4 py-2.5 rounded-xl font-black text-[10px] uppercase tracking-widest transition-all ${
                    tab === 'all'
                      ? 'bg-blue-600 text-white shadow-lg shadow-blue-500/20'
                      : 'text-zinc-500 hover:text-zinc-300'
                  }`}
                >
                  All ({filteredQueue.length})
                </button>
              </div>

              {/* Interactive Calendar Date Picker */}
              <div className={`flex items-center gap-2 px-3.5 py-2 rounded-2xl border transition-all ${
                tab === 'calendar' ? 'bg-blue-600/15 border-blue-500/40 text-blue-300 shadow-lg shadow-blue-500/10' : 'bg-white/5 border-white/10 text-zinc-400 hover:border-white/20'
              }`}>
                <Calendar size={15} className="text-blue-400 shrink-0" />
                <span className="text-[10px] font-black uppercase tracking-wider hidden sm:inline text-zinc-400">Date:</span>
                <ClinicalDatePicker
                  compact
                  align="right"
                  value={selectedDate}
                  onChange={(val) => {
                    if (!val) {
                      setTab('today');
                      setSelectedDate(getTodayStr());
                    } else {
                      setSelectedDate(val);
                      setTab('calendar');
                    }
                  }}
                />
                {tab === 'calendar' && (
                  <button
                    onClick={() => {
                      setTab('today');
                      setSelectedDate(getTodayStr());
                    }}
                    className="p-1 hover:bg-white/10 rounded-lg text-amber-400 transition-colors ml-1"
                    title="Reset to Today"
                  >
                    <RotateCcw size={12} />
                  </button>
                )}
              </div>
            </div>
          </header>

          {/* Dynamic Filter Status Banner */}
          <div className="mb-6 p-4 rounded-2xl bg-white/5 border border-white/5 flex items-center justify-between flex-wrap gap-3">
            <div className="flex items-center gap-3">
              <div className={`w-2.5 h-2.5 rounded-full ${
                tab === 'today' ? 'bg-emerald-400 animate-pulse shadow-[0_0_8px_#10b981]' :
                tab === 'past' ? 'bg-amber-400' :
                'bg-blue-400'
              }`}></div>
              <div>
                <p className="text-xs font-black text-white uppercase tracking-tight">
                  {tab === 'today' && `Today's Active OP Queue (${formatDisplayDate(new Date())})`}
                  {tab === 'past' && "Past OP Archive (Yesterday & Previous Days)"}
                  {tab === 'calendar' && `Filtered Date: ${formatDisplayDate(selectedDate)}`}
                  {tab === 'all' && "Complete Consultation Records"}
                </p>
                <p className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest mt-0.5">
                  {tab === 'today' && "Showing only patients scheduled for today. Unattended or completed tokens from yesterday roll over to Past."}
                  {tab === 'past' && "Archived records of previous days' OP tokens and completed appointments."}
                  {tab === 'calendar' && `Displaying all OP tokens scheduled for ${selectedDate}.`}
                  {tab === 'all' && "Displaying all OP tokens across all dates."}
                </p>
              </div>
            </div>
            <span className="text-[10px] font-black uppercase tracking-widest text-zinc-400 bg-black/40 px-3 py-1.5 rounded-xl border border-white/5">
              {displayData.length} Token(s) Listed
            </span>
          </div>

          <div className="bg-zinc-950/80 rounded-[48px] border border-blue-500/20 shadow-2xl overflow-hidden noise-overlay">
            <div className="p-8 bg-white/5 border-b border-white/5 flex flex-col md:flex-row gap-6 items-center">
              <div className="relative flex-1 w-full">
                <SearchIcon className="absolute left-5 top-1/2 -translate-y-1/2 text-zinc-500" size={18} />
                <input
                  type="text"
                  placeholder="SEARCH PATIENT, TOKEN, OR NODE ID..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-14 pr-6 py-4 bg-white/5 border border-white/5 rounded-2xl outline-none text-xs font-black uppercase tracking-widest text-white focus:border-blue-500/30 transition-all shadow-inner placeholder:text-zinc-650"
                />
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead className="text-[10px] font-black text-zinc-500 uppercase tracking-[0.3em] bg-white/5">
                  <tr>
                    <th className="px-8 py-6">Node Token</th>
                    <th className="px-8 py-6">Date</th>
                    <th className="px-8 py-6">Biological Profile</th>
                    <th className="px-8 py-6">Consultation Mode</th>
                    <th className="px-8 py-6">Diagnostic Case</th>
                    <th className="px-8 py-6">System Status</th>
                    <th className="px-8 py-6 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {displayData.length > 0 ? displayData.map((p, i) => {
                    return (
                      <tr key={i} className={`hover:bg-white/5 transition-all ${p.isEmergency ? 'bg-red-500/5' : ''}`}>
                        <td className="px-8 py-8">
                          <div className={`w-16 h-16 rounded-[24px] flex flex-col items-center justify-center border-2 ${
                            p.isEmergency ? 'bg-red-500/10 border-red-500/20 text-red-400 animate-pulse' : 'bg-blue-500/10 border-blue-500/20 text-blue-400'
                          }`}>
                            <span className="text-[8px] font-black uppercase opacity-60">Token</span>
                            <span className="text-xl sm:text-2xl font-black font-mono tracking-tight">#{formatToken(p.tokenNumber)}</span>
                          </div>
                        </td>
                        <td className="px-8 py-8 whitespace-nowrap">
                          <div className="flex flex-col gap-1.5">
                            <div className="flex items-center gap-2">
                              <Calendar size={13} className="text-blue-400 shrink-0" />
                              <span className="text-xs font-black text-white tracking-wide">
                                {formatDisplayDate(p.date || p.createdAt)}
                              </span>
                            </div>
                            <div className="flex items-center gap-2 flex-wrap">
                              {p.time && (
                                <span className="text-[10px] font-bold text-zinc-400 flex items-center gap-1">
                                  <Clock size={10} className="text-zinc-500" /> {p.time}
                                </span>
                              )}
                              {isTodayDate(p.date || p.createdAt) ? (
                                <span className="px-2 py-0.5 rounded-full text-[8px] font-black uppercase tracking-wider bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 inline-flex items-center gap-1">
                                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span> Today
                                </span>
                              ) : isPastDate(p.date || p.createdAt) ? (
                                <span className="px-2 py-0.5 rounded-full text-[8px] font-black uppercase tracking-wider bg-amber-500/10 text-amber-400 border border-amber-500/20 inline-flex items-center gap-1">
                                  <HistoryIcon size={9} /> Past
                                </span>
                              ) : (
                                <span className="px-2 py-0.5 rounded-full text-[8px] font-black uppercase tracking-wider bg-blue-500/10 text-blue-400 border border-blue-500/20 inline-flex items-center gap-1">
                                  Upcoming
                                </span>
                              )}
                            </div>
                          </div>
                        </td>
                        <td className="px-8 py-8">
                          <div className="flex items-center gap-4">
                            <div className="w-12 h-12 bg-white/5 rounded-2xl flex items-center justify-center text-zinc-400 font-black text-lg border border-white/10 shadow-inner">
                              {p.patientName?.charAt(0) || 'P'}
                            </div>
                            <div>
                              <p className="font-black text-white uppercase tracking-tight truncate max-w-[140px]">{p.patientName}</p>
                              <p className="text-[10px] font-black text-blue-400 uppercase tracking-widest mt-1">{p.patientId}</p>
                            </div>
                          </div>
                        </td>
                        <td className="px-8 py-8">
                          <span className="px-3.5 py-1.5 rounded-full text-[9px] font-black uppercase tracking-widest border bg-blue-500/10 text-blue-400 border-blue-500/20 inline-flex items-center gap-1.5">
                            <Video size={12} /> {p.consultationType || 'Online Video OP'}
                          </span>
                        </td>
                        <td className="px-8 py-8">
                          <p className="text-xs font-bold text-zinc-300 uppercase tracking-tight truncate max-w-[180px]" title={p.problemDescription}>{p.problemDescription}</p>
                          <p className="text-[9px] font-black text-zinc-500 uppercase tracking-widest mt-1">
                            Ref: {p.appointmentId ? p.appointmentId.slice(-6) : 'ONLINE'}
                          </p>
                        </td>
                        <td className="px-8 py-8">
                          <span className="flex items-center gap-2 text-[10px] font-black text-zinc-400 uppercase tracking-widest">
                            <div className={`w-2 h-2 rounded-full ${p.status === 'Pending' || p.status === 'Booked' ? 'bg-amber-400 shadow-[0_0_8px_rgba(251,191,36,0.5)]' : 'bg-emerald-400'}`}></div>
                            {p.status}
                          </span>
                        </td>
                        <td className="px-8 py-8 text-right">
                          <div className="flex justify-end gap-3">
                            {p.status === 'Pending' ? (
                              <button
                                onClick={() => handleAccept(p._id)}
                                className="px-8 py-4 bg-emerald-600 text-white rounded-2xl text-[10px] font-black uppercase tracking-[0.2em] shadow-xl shadow-emerald-500/20 hover:bg-emerald-500 transition-all active:scale-95 border border-emerald-400/20"
                              >
                                ACCEPT NODE
                              </button>
                            ) : (
                              <>
                                <button
                                  onClick={() => openMeetingSetup(p)}
                                  className={`p-4 rounded-2xl transition-all shadow-md active:scale-90 border ${p.meetingId ? 'bg-blue-600/10 border-blue-500/20 text-blue-400' : 'bg-white/5 border-white/10 text-zinc-500 hover:text-white'}`}
                                  title="Configure Video Node"
                                >
                                  <Settings size={20} />
                                </button>
                                <button
                                  onClick={() => navigate('/doctor/chat', { state: { startChat: true, targetUserId: p.patientId, appointmentId: p._id } })}
                                  className="p-4 bg-white/5 border border-white/10 text-emerald-400 rounded-2xl hover:bg-emerald-600 hover:text-white transition-all shadow-md active:scale-90"
                                  title="Open neural link"
                                >
                                  <MessageCircle size={20} />
                                </button>
                                <button
                                  onClick={() => handleToggleMeetingReady(p._id, p.isMeetingReady)}
                                  className={`px-6 py-4 rounded-2xl text-[10px] font-black uppercase tracking-widest transition-all border ${p.isMeetingReady ? 'bg-emerald-600 text-white border-emerald-500 shadow-emerald-500/20' : 'bg-white/5 border-white/10 text-zinc-500 hover:text-white'}`}
                                >
                                  {p.isMeetingReady ? 'ARENA READY' : 'TAKE VIDEO'}
                                </button>
                                <button
                                  className={`px-8 py-4 bg-blue-600 text-white rounded-2xl text-[10px] font-black uppercase tracking-[0.2em] shadow-xl shadow-blue-500/20 hover:bg-blue-500 transition-all active:scale-95 border border-blue-400/20 ${!p.isMeetingReady && 'opacity-30 grayscale pointer-events-none'}`}
                                  onClick={() => handleAttend(p)}
                                  disabled={!p.isMeetingReady}
                                >
                                  JOIN
                                </button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  }) : (
                    <tr>
                      <td colSpan="7" className="px-10 py-28 text-center">
                         <div className="flex flex-col items-center justify-center max-w-sm mx-auto">
                            <div className="w-16 h-16 rounded-3xl bg-white/5 border border-white/10 flex items-center justify-center text-zinc-500 mb-4 shadow-inner">
                              {tab === 'today' ? <CalendarDays size={32} className="text-blue-400" /> : <Clock size={32} />}
                            </div>
                            <p className="text-sm font-black text-white uppercase tracking-wider">
                              {tab === 'today' && "Today's Clinical Queue is Clear"}
                              {tab === 'past' && "No Past OP Records Found"}
                              {tab === 'calendar' && `No Tokens on ${selectedDate}`}
                              {tab === 'all' && "No Consultations in Queue"}
                            </p>
                            <p className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest mt-1">
                              {tab === 'today'
                                ? "Daily reset active. Yesterday's appointments are archived in the Past OP tab."
                                : "Try choosing another date or clearing your search filter."}
                            </p>
                            {tab !== 'today' && (
                              <button
                                onClick={() => { setTab('today'); setSelectedDate(getTodayStr()); }}
                                className="mt-4 px-4 py-2 bg-blue-600/20 text-blue-400 border border-blue-500/30 rounded-xl text-[10px] font-black uppercase tracking-wider hover:bg-blue-600 hover:text-white transition-all flex items-center gap-1.5"
                              >
                                <RotateCcw size={12} /> View Today's Queue
                              </button>
                            )}
                         </div>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </main>
      </div>

      {/* Meeting Setup Modal */}
      {showMeetingModal && (
        <div className="fixed inset-0 z-[2000] bg-black/80 backdrop-blur-xl flex items-center justify-center p-6 animate-in fade-in duration-300">
           <div className="w-full max-w-lg rounded-[56px] bg-[#0A0A0A] border border-blue-500/20 shadow-2xl overflow-hidden transition-all duration-500">
              <div className="p-10 border-b border-white/5 flex items-center justify-between bg-white/5">
                 <div className="text-left">
                    <h2 className="text-2xl font-black uppercase tracking-tight text-white">Video Node Config</h2>
                    <p className="text-[10px] font-black text-blue-500 uppercase tracking-[0.3em] mt-1">Scheduled Specialized Handshake</p>
                 </div>
                 <button onClick={() => setShowMeetingModal(false)} className="p-4 rounded-[20px] transition-all border bg-zinc-900 border-white/5 text-zinc-500 hover:text-white"><X size={24} strokeWidth={3} /></button>
              </div>

              <form onSubmit={handleSaveMeeting} className="p-10 space-y-8 text-left">
                 <div className="space-y-6">
                    <div className="space-y-2">
                       <label className="text-[9px] font-black text-slate-500 uppercase tracking-[0.3em] ml-1">Meeting ID</label>
                       <div className="relative">
                          <Shield size={16} className="absolute left-5 top-5 text-blue-500" />
                          <input
                            className="w-full p-5 pl-14 rounded-3xl border bg-zinc-900 border-white/5 text-white outline-none font-black uppercase text-xs transition-all focus:border-blue-500/30"
                            placeholder="NODE ID"
                            value={meetingForm.meetingId}
                            onChange={(e) => setMeetingForm({...meetingForm, meetingId: e.target.value.toUpperCase()})}
                            required
                          />
                       </div>
                    </div>

                    <div className="space-y-2">
                       <label className="text-[9px] font-black text-slate-500 uppercase tracking-[0.3em] ml-1">Passkey</label>
                       <div className="relative">
                          <Settings size={16} className="absolute left-5 top-5 text-purple-500" />
                          <input
                            className="w-full p-5 pl-14 rounded-3xl border bg-zinc-900 border-white/5 text-white outline-none font-black uppercase text-xs transition-all focus:border-purple-500/30"
                            placeholder="ENCRYPTION KEY"
                            value={meetingForm.meetingPassword}
                            onChange={(e) => setMeetingForm({...meetingForm, meetingPassword: e.target.value.toUpperCase()})}
                            required
                          />
                       </div>
                    </div>

                    <div className="space-y-3">
                       <label className="text-[9px] font-black text-slate-500 uppercase tracking-[0.3em] ml-1">Scheduled Time Node</label>
                       <div className="relative">
                          <Clock size={16} className="absolute left-5 top-5 text-amber-500" />
                          <input
                            className="w-full p-5 pl-14 rounded-3xl border bg-zinc-900 border-white/5 text-white outline-none font-black uppercase text-xs transition-all focus:border-amber-500/30"
                            placeholder="HH:MM AM/PM"
                            value={meetingForm.scheduledVideoTime}
                            onChange={(e) => setMeetingForm({...meetingForm, scheduledVideoTime: e.target.value})}
                            required
                          />
                       </div>

                       {/* Quick Select Timing Chips */}
                       <div className="space-y-1.5 pt-1">
                          <p className="text-[8px] font-black text-zinc-500 uppercase tracking-widest ml-1">Quick Select Timing:</p>
                          <div className="flex flex-wrap gap-2">
                             {[
                                'NOW (IMMEDIATE)',
                                '09:00 AM',
                                '10:30 AM',
                                '12:00 PM',
                                '02:30 PM',
                                '04:00 PM',
                                '06:00 PM',
                                '07:30 PM'
                             ].map((slot) => {
                                const isNow = slot === 'NOW (IMMEDIATE)';
                                const getTimeStr = () => {
                                   if (isNow) {
                                      return new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: true });
                                   }
                                   return slot;
                                };
                                const activeStr = getTimeStr();
                                const isSelected = meetingForm.scheduledVideoTime === activeStr || meetingForm.scheduledVideoTime === slot;
                                return (
                                   <button
                                     key={slot}
                                     type="button"
                                     onClick={() => setMeetingForm({ ...meetingForm, scheduledVideoTime: activeStr })}
                                     className={`px-3 py-1.5 rounded-xl text-[9px] font-mono font-bold uppercase transition-all border ${
                                       isSelected
                                         ? 'bg-amber-500 text-black border-amber-400 shadow-md font-black'
                                         : 'bg-white/5 border-white/5 text-zinc-400 hover:text-white hover:bg-white/10'
                                     }`}
                                   >
                                      {slot}
                                   </button>
                                );
                             })}
                          </div>
                       </div>
                    </div>
                 </div>

                 <div className="flex gap-4 pt-6">
                    <button type="button" onClick={() => setShowMeetingModal(false)} className="flex-1 py-6 rounded-[32px] font-black uppercase text-[10px] tracking-[0.3em] transition-all border border-white/5 text-zinc-500 hover:bg-white/5">Abort</button>
                    <button
                      type="submit"
                      disabled={savingMeeting}
                      className="flex-[2] bg-blue-600 text-white py-6 rounded-[32px] font-black uppercase tracking-[0.3em] text-[10px] shadow-2xl shadow-blue-500/40 hover:bg-blue-700 transition-all flex items-center justify-center gap-4 active:scale-95 disabled:opacity-50"
                    >
                       {savingMeeting ? <Loader2 className="animate-spin" size={20} /> : <Save size={20} strokeWidth={3} />}
                       Synchronize Config
                    </button>
                 </div>
              </form>
           </div>
        </div>
      )}
    </div>
  );
};

export default PatientQueue;
