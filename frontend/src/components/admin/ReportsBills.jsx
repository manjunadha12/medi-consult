import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import Sidebar from '../common/Sidebar';
import Navbar from '../common/Navbar';
import api from '../../utils/api';
import {
  FileText, CreditCard, Download, ExternalLink, TrendingUp,
  AlertTriangle, IndianRupee, RefreshCw, CheckCircle, XCircle, Clock, Loader2,
  ShieldCheck, Image as ImageIcon, X, Copy, Check, Calendar, User, Phone,
  Stethoscope, Eye, AlertCircle
} from 'lucide-react';
import useStore from '../../store/useStore';
import { toast } from 'react-hot-toast';

const ReportsBills = () => {
  const { theme } = useStore();
  const navigate = useNavigate();
  const [payments, setPayments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filterStatus, setFilterStatus] = useState('all');

  // Modern Reconciliation Modal state
  const [selectedReconcile, setSelectedReconcile] = useState(null);
  const [reconciling, setReconciling] = useState(false);
  const [copiedUtr, setCopiedUtr] = useState(false);

  const fetchPayments = async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/admin/payments');
      setPayments(Array.isArray(data) ? data : []);
    } catch (err) {
      toast.error("Failed to sync financial registry");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPayments();
  }, []);

  const getScreenshotUrl = (path) => {
    if (!path) return '';
    if (path.startsWith('http://') || path.startsWith('https://')) return path;
    const clean = path.replace(/\\/g, '/').replace(/^\/+/, '');
    // In dev / browser environment, relative path routes via Vite proxy, with fallback in onError
    return `/${clean}`;
  };

  const handleConfirmPayment = async (appointmentId, status = 'Paid') => {
    setReconciling(true);
    try {
      await api.put(`/admin/payment-override/${appointmentId}`, { status });
      toast.success(
        status === 'Paid'
          ? "Payment Verified! Schedule unlocked & message dispatched to patient."
          : `Transaction status updated to ${status}`
      );
      setSelectedReconcile(null);
      fetchPayments();
    } catch (err) {
      toast.error("Failed to verify transaction node");
    } finally {
      setReconciling(false);
    }
  };

  const copyUtr = (text) => {
    if (!text) return;
    navigator.clipboard.writeText(text);
    setCopiedUtr(true);
    toast.success("UTR / Transaction ID copied");
    setTimeout(() => setCopiedUtr(false), 2000);
  };

  const filtered = payments.filter(p => {
    const q = search.toLowerCase();
    const matchesSearch =
      (p.patientName || '').toLowerCase().includes(q) ||
      (p.appointmentId || '').toLowerCase().includes(q) ||
      (p.patientId || '').toLowerCase().includes(q) ||
      (p.transactionId || '').toLowerCase().includes(q);
    const matchesStatus = filterStatus === 'all' || p.paymentStatus === filterStatus;
    return matchesSearch && matchesStatus;
  });

  const totalRevenue = payments.filter(p => p.paymentStatus === 'Paid').reduce((acc, curr) => acc + (curr.fee || 0), 0);
  const pendingRevenue = payments.filter(p => p.paymentStatus === 'Pending' || p.paymentStatus === 'Verifying').reduce((acc, curr) => acc + (curr.fee || 0), 0);
  const verifyingCount = payments.filter(p => p.paymentStatus === 'Verifying').length;

  return (
    <div className={`flex min-h-screen transition-colors duration-500 text-left ${theme === 'dark' ? 'bg-[#050505] text-zinc-300' : 'bg-[#F8FAFC] text-slate-600'} pb-24`}>
      <Sidebar role="admin" />
      <div className="flex-1 flex flex-col overflow-hidden relative">
        <Navbar />
        <main className="flex-1 overflow-y-auto p-6 space-y-8 custom-scrollbar relative z-10">

          {/* Header */}
          <header className="flex flex-col md:flex-row justify-between items-start md:items-end gap-6">
            <div className="text-left">
              <div className="flex items-center gap-2 mb-1">
                <span className="w-2 h-2 rounded-full bg-rose-500"></span>
                <p className="text-[10px] font-black text-rose-500 uppercase tracking-[0.3em]">Institutional Finance</p>
              </div>
              <h1 className={`text-3xl lg:text-4xl font-black uppercase tracking-tight ${theme === 'dark' ? 'text-white' : 'text-slate-800'}`}>
                Reconciliation & Ledger
              </h1>
              <p className="text-zinc-500 font-bold uppercase text-[10px] tracking-widest mt-1">
                Transaction monitoring, payment screenshot verification & automated schedule synchronization
              </p>
            </div>
            <div className="flex items-center gap-3">
              {verifyingCount > 0 && (
                <div className="px-4 py-2.5 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-amber-400 text-[10px] font-black uppercase tracking-wider flex items-center gap-2 shadow-sm animate-pulse">
                  <Clock size={14} />
                  <span>{verifyingCount} Awaiting Verification</span>
                </div>
              )}
              <button
                onClick={fetchPayments}
                className={`border px-5 py-3 rounded-2xl font-black text-[10px] uppercase tracking-widest flex items-center gap-2 transition-all ${
                  theme === 'dark' ? 'bg-white/5 border-white/10 text-zinc-400 hover:text-white' : 'bg-white border-slate-200 text-slate-700'
                }`}
              >
                <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
                <span>Refresh Ledger</span>
              </button>
            </div>
          </header>

          {/* Search & Filter Bar */}
          <div className={`p-4 rounded-[32px] border backdrop-blur-3xl flex flex-col md:flex-row gap-4 transition-all duration-500 ${
            theme === 'dark' ? 'bg-[#0A0A0B] border-white/5 shadow-2xl' : 'bg-white border-slate-100 shadow-sm'
          }`}>
            <div className="relative flex-1">
              <input
                type="text"
                placeholder="SEARCH BY UTR, TRANSACTION ID, PATIENT NAME OR ID..."
                className={`w-full pl-6 pr-6 py-4 border-none rounded-2xl outline-none font-black text-xs tracking-wider transition-all uppercase ${
                  theme === 'dark' ? 'bg-white/5 text-white placeholder:text-zinc-600 focus:bg-white/10 shadow-inner' : 'bg-slate-50 text-slate-800 placeholder:text-slate-400 shadow-inner'
                }`}
                value={search}
                onChange={e => setSearch(e.target.value)}
              />
            </div>
            <div className="flex flex-wrap gap-2 p-1 bg-white/5 rounded-2xl border border-white/5">
              {['all', 'Verifying', 'Paid', 'Pending', 'Failed'].map(status => (
                <button
                  key={status}
                  onClick={() => setFilterStatus(status)}
                  className={`px-5 py-2.5 rounded-xl text-[9px] font-black uppercase tracking-widest transition-all ${
                    filterStatus === status ? 'bg-blue-600 text-white shadow-lg shadow-blue-600/30' : 'text-zinc-500 hover:text-zinc-300'
                  }`}
                >
                  {status}
                </button>
              ))}
            </div>
          </div>

          {/* Ledger Table */}
          <div className={`rounded-[40px] border shadow-2xl overflow-hidden transition-all duration-500 ${
            theme === 'dark' ? 'bg-[#0A0A0B] border-white/5' : 'bg-white border-slate-100'
          }`}>
            <div className={`p-6 sm:p-8 border-b flex justify-between items-center ${
              theme === 'dark' ? 'bg-white/[0.02] border-white/5' : 'bg-slate-50/50 border-slate-100'
            }`}>
              <h3 className={`font-black text-xs sm:text-sm uppercase tracking-[0.2em] ${theme === 'dark' ? 'text-white' : 'text-slate-800'}`}>
                Financial Reconciliation Registry
              </h3>
              <span className="text-[10px] font-black uppercase tracking-wider text-blue-500">
                {filtered.length} Recorded Transactions
              </span>
            </div>

            <div className="overflow-x-auto custom-scrollbar">
              {loading ? (
                <div className="p-32 flex flex-col items-center justify-center gap-6 opacity-40">
                  <Loader2 className="animate-spin text-blue-500" size={48} />
                  <p className="text-[12px] font-black uppercase tracking-[0.4em]">Synchronizing Registry...</p>
                </div>
              ) : filtered.length === 0 ? (
                <div className="p-32 flex flex-col items-center justify-center gap-4 text-center">
                  <CreditCard size={56} className="text-zinc-600 mx-auto" />
                  <p className="text-sm font-black uppercase tracking-wider text-white">No Transactions Found</p>
                  <p className="text-xs text-zinc-500">No payment records match your active search or filter.</p>
                </div>
              ) : (
                <table className="w-full text-left border-collapse">
                  <thead className={`text-[9px] font-black uppercase tracking-[0.2em] ${
                    theme === 'dark' ? 'bg-white/5 text-zinc-500' : 'bg-slate-50/50 text-gray-400'
                  }`}>
                    <tr>
                      <th className="px-8 py-5">Identity Node</th>
                      <th className="px-8 py-5">Clinical Service</th>
                      <th className="px-8 py-5 text-center">Protocol Cost</th>
                      <th className="px-8 py-5 text-center">Date & Time</th>
                      <th className="px-8 py-5 text-center">Payment Status</th>
                      <th className="px-8 py-5 text-center">Proof Screenshot</th>
                      <th className="px-8 py-5 text-right">Reconciliation Action</th>
                    </tr>
                  </thead>
                  <tbody className={`divide-y text-sm font-bold ${
                    theme === 'dark' ? 'divide-white/5 text-zinc-300' : 'divide-slate-50 text-slate-700'
                  }`}>
                    {filtered.map((item) => (
                      <tr key={item._id} className={`transition-all ${theme === 'dark' ? 'hover:bg-white/[0.02]' : 'hover:bg-slate-50/50'}`}>
                        {/* Identity */}
                        <td className="px-8 py-6">
                          <div className="flex flex-col cursor-pointer group/node" onClick={() => setSelectedReconcile(item)}>
                            <span className="font-black text-blue-500 text-xs tracking-widest uppercase">#{item.appointmentId}</span>
                            <span className={`mt-1 text-base font-black transition-colors group-hover/node:text-blue-500 ${theme === 'dark' ? 'text-white' : 'text-slate-800'}`}>
                              {item.patientName}
                            </span>
                            <span className="text-[9px] text-zinc-500 uppercase font-black tracking-tighter mt-0.5">
                              ID: {item.patientId} {item.transactionId && `• UTR: ${item.transactionId}`}
                            </span>
                          </div>
                        </td>

                        {/* Service & Doctor */}
                        <td className="px-8 py-6 text-left">
                          <div className="flex flex-col">
                            <p className="text-[10px] font-black text-zinc-500 uppercase tracking-widest mb-0.5">Specialist</p>
                            <p className={`font-black text-xs ${theme === 'dark' ? 'text-zinc-200' : 'text-slate-700'}`}>
                              {item.doctorName || 'Dr. Specialist'}
                            </p>
                            <p className="text-[9px] text-blue-500 uppercase mt-0.5 font-bold">
                              {item.specialization} • {item.consultationType} OP
                            </p>
                          </div>
                        </td>

                        {/* Cost */}
                        <td className="px-8 py-6 text-center">
                          <div className="inline-flex items-center gap-1 px-3.5 py-1.5 bg-zinc-950/60 rounded-xl border border-white/5 font-black text-sm text-white">
                            <span className="text-zinc-500 text-xs">₹</span>{item.fee?.toLocaleString() || 300}
                          </div>
                        </td>

                        {/* Sync Date */}
                        <td className="px-8 py-6 text-center text-[10px] text-zinc-400 uppercase font-black tracking-widest">
                          {new Date(item.date).toLocaleDateString()}
                          <p className="text-[8px] text-zinc-500 mt-0.5">{item.time || '09:00 AM'}</p>
                        </td>

                        {/* Status */}
                        <td className="px-8 py-6 text-center">
                          <span className={`px-3.5 py-1.5 rounded-xl text-[9px] font-black uppercase tracking-widest inline-flex items-center gap-1.5 border ${
                            item.paymentStatus === 'Paid'
                              ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'
                              : item.paymentStatus === 'Verifying'
                              ? 'bg-purple-500/10 text-purple-400 border-purple-500/30'
                              : item.paymentStatus === 'Failed'
                              ? 'bg-rose-500/10 text-rose-400 border-rose-500/30'
                              : 'bg-amber-500/10 text-amber-400 border-amber-500/30'
                          }`}>
                            <div className={`w-1.5 h-1.5 rounded-full ${
                              item.paymentStatus === 'Paid' ? 'bg-emerald-400' :
                              item.paymentStatus === 'Verifying' ? 'bg-purple-400 animate-pulse' :
                              item.paymentStatus === 'Failed' ? 'bg-rose-400' : 'bg-amber-400'
                            }`}></div>
                            {item.paymentStatus}
                          </span>
                        </td>

                        {/* Proof Photo Button */}
                        <td className="px-8 py-6 text-center">
                          {item.paymentScreenshot ? (
                            <button
                              onClick={() => setSelectedReconcile(item)}
                              className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-blue-600/10 hover:bg-blue-600 text-blue-400 hover:text-white border border-blue-500/20 text-[9px] font-black uppercase tracking-wider transition-all"
                              title="Click to view payment photo & reconcile"
                            >
                              <ImageIcon size={12} />
                              <span>View Photo</span>
                            </button>
                          ) : (
                            <span className="text-[9px] font-bold uppercase text-zinc-600">No Photo</span>
                          )}
                        </td>

                        {/* Reconciliation Action */}
                        <td className="px-8 py-6 text-right">
                          <div className="flex justify-end items-center gap-2">
                            <button
                              onClick={() => setSelectedReconcile(item)}
                              className={`px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all flex items-center gap-1.5 border shadow-sm ${
                                item.paymentStatus === 'Verifying'
                                  ? 'bg-purple-600 text-white border-purple-500 shadow-purple-600/30 hover:bg-purple-500'
                                  : item.paymentStatus !== 'Paid'
                                  ? 'bg-emerald-600/20 text-emerald-400 border-emerald-500/30 hover:bg-emerald-600 hover:text-white'
                                  : 'bg-white/5 text-zinc-400 hover:bg-white/10 hover:text-white border-white/5'
                              }`}
                              title="Open Reconciliation & Proof Modal"
                            >
                              <ShieldCheck size={14} />
                              <span>{item.paymentStatus === 'Paid' ? 'Reconciled' : 'Reconcile'}</span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </main>
      </div>

      {/* RECONCILIATION & PAYMENT PHOTO MODAL (Replaces native browser confirm) */}
      {selectedReconcile && (
        <div className="fixed inset-0 z-[1000] flex items-center justify-center p-4 sm:p-6 bg-black/85 backdrop-blur-md animate-in fade-in duration-200">
          <div className={`w-full max-w-4xl rounded-[40px] border shadow-2xl overflow-hidden flex flex-col max-h-[92vh] ${
            theme === 'dark' ? 'bg-[#0A0A0B] border-white/10' : 'bg-white border-slate-200'
          }`}>
            {/* Modal Header */}
            <div className="p-6 sm:p-8 border-b border-white/10 flex items-center justify-between">
              <div className="text-left">
                <div className="flex items-center gap-2 mb-1">
                  <span className="w-2 h-2 rounded-full bg-blue-500 animate-pulse"></span>
                  <p className="text-[10px] font-black text-blue-500 uppercase tracking-[0.25em]">Financial Reconciliation Node</p>
                </div>
                <h3 className={`text-xl font-black uppercase tracking-tight ${theme === 'dark' ? 'text-white' : 'text-slate-800'}`}>
                  Payment Proof & Verification
                </h3>
                <p className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest mt-0.5">
                  Protocol #{selectedReconcile.appointmentId} • Patient: {selectedReconcile.patientName} ({selectedReconcile.patientId})
                </p>
              </div>
              <button
                onClick={() => setSelectedReconcile(null)}
                className="p-3 hover:bg-white/10 rounded-2xl transition-all text-zinc-400 hover:text-white"
                title="Close Modal"
              >
                <X size={22} />
              </button>
            </div>

            {/* Modal Body: Two Columns */}
            <div className="flex-1 overflow-y-auto p-6 sm:p-8 custom-scrollbar">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-start">

                {/* Left: Payment Photo / Proof Viewer */}
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <p className="text-[10px] font-black uppercase tracking-widest text-zinc-400 flex items-center gap-2">
                      <ImageIcon size={14} className="text-blue-500" />
                      Uploaded Payment Screenshot
                    </p>
                    {selectedReconcile.paymentScreenshot && (
                      <a
                        href={getScreenshotUrl(selectedReconcile.paymentScreenshot)}
                        target="_blank"
                        rel="noreferrer"
                        className="text-[9px] font-black uppercase tracking-wider text-blue-400 hover:text-blue-300 underline flex items-center gap-1"
                      >
                        <ExternalLink size={12} />
                        Full High-Res View
                      </a>
                    )}
                  </div>

                  <div className="relative rounded-3xl overflow-hidden border border-white/10 bg-black/40 min-h-[320px] flex items-center justify-center p-2 group shadow-inner">
                    {selectedReconcile.paymentScreenshot ? (
                      <img
                        src={getScreenshotUrl(selectedReconcile.paymentScreenshot)}
                        alt="Payment Screenshot Proof"
                        className="max-h-[420px] w-auto max-w-full object-contain rounded-2xl transition-transform duration-300 group-hover:scale-[1.02]"
                        onError={(e) => {
                          if (!e.target.dataset.triedFallback) {
                            e.target.dataset.triedFallback = 'true';
                            const clean = (selectedReconcile.paymentScreenshot || '').replace(/\\/g, '/').replace(/^\/+/, '');
                            const host = typeof window !== 'undefined' ? window.location.hostname : '127.0.0.1';
                            e.target.src = `http://${host}:5001/${clean}`;
                            return;
                          }
                          e.target.onerror = null;
                          e.target.src = 'https://via.placeholder.com/600x400?text=Payment+Screenshot+Unavailable';
                        }}
                      />
                    ) : (
                      <div className="text-center p-8 space-y-3">
                        <ImageIcon size={48} className="mx-auto text-zinc-600" />
                        <p className="text-xs font-black uppercase tracking-wider text-zinc-400">
                          No Photo Uploaded
                        </p>
                        <p className="text-[10px] text-zinc-500 max-w-xs">
                          Patient submitted manual UTR reference without attaching an image receipt.
                        </p>
                      </div>
                    )}
                  </div>

                  {/* Transaction ID / UTR Card */}
                  <div className="p-4 rounded-2xl bg-white/5 border border-white/5 flex items-center justify-between">
                    <div>
                      <p className="text-[8px] font-black text-zinc-500 uppercase tracking-widest">Claimed UPI / Bank UTR</p>
                      <p className="text-base font-mono font-black text-white uppercase tracking-wider mt-0.5">
                        {selectedReconcile.transactionId || 'NOT RECORDED'}
                      </p>
                    </div>
                    {selectedReconcile.transactionId && (
                      <button
                        onClick={() => copyUtr(selectedReconcile.transactionId)}
                        className="p-2.5 rounded-xl bg-blue-600/10 hover:bg-blue-600 text-blue-400 hover:text-white transition-all border border-blue-500/20"
                        title="Copy UTR ID"
                      >
                        {copiedUtr ? <Check size={16} className="text-emerald-400" /> : <Copy size={16} />}
                      </button>
                    )}
                  </div>
                </div>

                {/* Right: Consultation & Patient Breakdown */}
                <div className="space-y-6">
                  <div className="p-6 rounded-3xl bg-white/5 border border-white/5 space-y-4">
                    <h4 className="text-xs font-black uppercase tracking-[0.2em] text-blue-400 pb-2 border-b border-white/5">
                      Consultation Specifications
                    </h4>

                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <p className="text-[8px] font-black text-zinc-500 uppercase tracking-widest">Patient Name</p>
                        <p className="text-sm font-black text-white mt-0.5">{selectedReconcile.patientName}</p>
                      </div>
                      <div>
                        <p className="text-[8px] font-black text-zinc-500 uppercase tracking-widest">Patient ID</p>
                        <p className="text-sm font-mono font-black text-blue-400 mt-0.5">{selectedReconcile.patientId}</p>
                      </div>
                      <div>
                        <p className="text-[8px] font-black text-zinc-500 uppercase tracking-widest">Attending Specialist</p>
                        <p className="text-sm font-black text-white mt-0.5">{selectedReconcile.doctorName}</p>
                      </div>
                      <div>
                        <p className="text-[8px] font-black text-zinc-500 uppercase tracking-widest">Department</p>
                        <p className="text-sm font-bold text-zinc-300 mt-0.5">{selectedReconcile.specialization}</p>
                      </div>
                      <div>
                        <p className="text-[8px] font-black text-zinc-500 uppercase tracking-widest">Consultation Date</p>
                        <p className="text-sm font-black text-white mt-0.5">{new Date(selectedReconcile.date).toLocaleDateString()}</p>
                      </div>
                      <div>
                        <p className="text-[8px] font-black text-zinc-500 uppercase tracking-widest">Scheduled Time</p>
                        <p className="text-sm font-black text-amber-400 mt-0.5">{selectedReconcile.time || '09:00 AM'}</p>
                      </div>
                      <div>
                        <p className="text-[8px] font-black text-zinc-500 uppercase tracking-widest">Protocol Cost</p>
                        <p className="text-lg font-black text-emerald-400 mt-0.5">₹{selectedReconcile.fee || 300}</p>
                      </div>
                      <div>
                        <p className="text-[8px] font-black text-zinc-500 uppercase tracking-widest">Current Status</p>
                        <p className="text-sm font-black uppercase text-purple-400 mt-0.5">{selectedReconcile.paymentStatus}</p>
                      </div>
                    </div>
                  </div>

                  {/* Verification Impact Notice */}
                  <div className="p-5 rounded-3xl bg-blue-500/10 border border-blue-500/20 text-blue-300 space-y-2">
                    <p className="text-[10px] font-black uppercase tracking-widest flex items-center gap-2 text-blue-400">
                      <AlertCircle size={15} />
                      Automated Verification Handshake
                    </p>
                    <p className="text-xs leading-relaxed text-zinc-300">
                      Upon approving, the payment status updates to <strong className="text-emerald-400 font-black">PAID</strong>. The patient's <strong>Consultation Schedule & Room Code</strong> will unlock instantly, and an automated SMS/chat notification with the date, time, and room code will be dispatched.
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Modal Footer Controls */}
            <div className="p-6 sm:p-8 border-t border-white/10 flex flex-col sm:flex-row gap-4 items-center justify-between">
              <button
                onClick={() => setSelectedReconcile(null)}
                className="w-full sm:w-auto px-6 py-3.5 rounded-2xl bg-white/5 hover:bg-white/10 text-zinc-400 hover:text-white text-[10px] font-black uppercase tracking-widest transition-all"
              >
                Dismiss
              </button>

              <div className="flex gap-3 w-full sm:w-auto">
                {selectedReconcile.paymentStatus !== 'Failed' && (
                  <button
                    onClick={() => handleConfirmPayment(selectedReconcile._id, 'Failed')}
                    disabled={reconciling}
                    className="flex-1 sm:flex-none px-6 py-3.5 rounded-2xl bg-rose-500/10 hover:bg-rose-500 text-rose-400 hover:text-white border border-rose-500/20 text-[10px] font-black uppercase tracking-widest transition-all disabled:opacity-50"
                  >
                    Flag / Reject
                  </button>
                )}

                {selectedReconcile.paymentStatus !== 'Paid' && (
                  <button
                    onClick={() => handleConfirmPayment(selectedReconcile._id, 'Paid')}
                    disabled={reconciling}
                    className="flex-1 sm:flex-none px-8 py-3.5 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white text-[10px] font-black uppercase tracking-widest shadow-xl shadow-emerald-600/30 transition-all flex items-center justify-center gap-2 disabled:opacity-50"
                  >
                    {reconciling ? (
                      <Loader2 size={16} className="animate-spin" />
                    ) : (
                      <ShieldCheck size={16} />
                    )}
                    <span>Verify & Unlock Schedule</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ReportsBills;
