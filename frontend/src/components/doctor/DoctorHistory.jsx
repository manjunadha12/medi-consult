import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import Navbar from '../common/Navbar';
import useStore from '../../store/useStore';
import api, { BACKEND_URL } from '../../utils/api';
import { printDocument } from '../../utils/mobileActions';
import {
  History as HistoryIcon, Clock, CreditCard, Activity,
  Stethoscope, ChevronRight, Search, Filter,
  Download, FileText, Brain, Shield, Info, Loader2,
  Calendar, MapPin, CheckCircle, AlertCircle, TrendingUp, ChevronLeft,
  Folder, File, ClipboardList, Paperclip, Star, X, Pill, Eye, ExternalLink, Printer, User, Video, MessageCircle
} from 'lucide-react';
import { toast } from 'react-hot-toast';

const DoctorHistory = () => {
  const { theme, user } = useStore();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('all'); // 'all', 'consultations', 'prescriptions', 'diagnoses', 'reports'
  const [search, setSearch] = useState('');
  const [dateFilter, setDateFilter] = useState('all'); // 'all', 'today', 'week', 'month', 'year'

  // Datasets from backend endpoints
  const [appointments, setAppointments] = useState([]);
  const [diagnoses, setDiagnoses] = useState([]);
  const [prescriptions, setPrescriptions] = useState([]);
  const [reports, setReports] = useState([]);

  // Detail Modal State
  const [selectedRecord, setSelectedRecord] = useState(null);

  useEffect(() => {
    fetchHistory();
  }, [user?.doctorId, user?._id]);

  const fetchHistory = async () => {
    const doctorKey = user?.doctorId || user?._id;
    setLoading(true);

    try {
      const [apptsRes, queueRes, diagRes, prescRes, reportsRes] = await Promise.allSettled([
        api.get('/appointments/doctor-history'),
        api.get('/appointments/doctor-queue'),
        api.get(`/clinical-diagnosis/history/doctor/${doctorKey}`),
        api.get('/doctors/prescriptions'),
        api.get('/reports/doctor-reports')
      ]);

      // Combine both doctor-history and doctor-queue so all OP consultations (historical and active) appear
      const combinedAppts = [];
      const seenApptIds = new Set();

      const addAppt = (item) => {
        if (!item) return;
        const key = item._id || item.appointmentId;
        if (key && !seenApptIds.has(key)) {
          seenApptIds.add(key);
          combinedAppts.push(item);
        }
      };

      if (apptsRes.status === 'fulfilled' && Array.isArray(apptsRes.value.data)) {
        apptsRes.value.data.forEach(addAppt);
      }
      if (queueRes.status === 'fulfilled' && Array.isArray(queueRes.value.data)) {
        queueRes.value.data.forEach(addAppt);
      }

      setAppointments(combinedAppts);

      if (diagRes.status === 'fulfilled') {
        setDiagnoses(Array.isArray(diagRes.value.data) ? diagRes.value.data : []);
      }
      if (prescRes.status === 'fulfilled') {
        setPrescriptions(Array.isArray(prescRes.value.data) ? prescRes.value.data : []);
      }
      if (reportsRes.status === 'fulfilled') {
        setReports(Array.isArray(reportsRes.value.data) ? reportsRes.value.data : []);
      }
    } catch (err) {
      console.error("[DOCTOR_HISTORY_FETCH_ERROR]:", err);
      toast.error("Failed to sync clinical records");
    } finally {
      setLoading(false);
    }
  };

  const printRecord = (record) => {
    const content = `
      <html>
        <head>
          <title>Clinical Record Summary - Dr. ${user?.name || 'Specialist'}</title>
          <style>
            body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; padding: 40px; color: #1e293b; line-height: 1.6; }
            .header { border-bottom: 2px solid #2563eb; padding-bottom: 20px; margin-bottom: 30px; display: flex; justify-content: space-between; align-items: flex-start; }
            .section { margin-bottom: 22px; }
            .section-title { font-weight: 800; font-size: 13px; text-transform: uppercase; color: #2563eb; margin-bottom: 6px; border-left: 4px solid #2563eb; padding-left: 10px; }
            .value { font-size: 14px; font-weight: 600; color: #0f172a; }
            .badge { display: inline-block; padding: 3px 8px; border-radius: 6px; font-size: 11px; font-weight: 700; background: #eff6ff; color: #1d4ed8; }
            .footer { margin-top: 40px; padding-top: 20px; border-top: 1px solid #e2e8f0; font-size: 11px; color: #64748b; display: flex; justify-content: space-between; }
          </style>
        </head>
        <body>
          <div class="header">
            <div>
              <h1 style="margin:0; font-size: 22px; color: #0f172a; font-weight: 900;">MEDICONSULT CLINICAL SUMMARY</h1>
              <p style="margin:4px 0 0 0; font-size: 12px; color: #64748b; font-weight: 700;">OFFICIAL PHYSICIAN CONSULTATION RECORD</p>
            </div>
            <div style="text-align: right;">
              <p style="margin:0; font-weight: 800; font-size: 14px;">Dr. ${user?.name || record.doctorName || 'Specialist'}</p>
              <p style="margin:2px 0 0 0; font-size: 11px; color: #64748b;">DATE: ${new Date(record.consultationDate || record.date || record.createdAt).toLocaleString()}</p>
            </div>
          </div>

          <div class="section">
            <div class="section-title">Patient Identification</div>
            <p class="value"><strong>Name:</strong> ${record.patientName || 'Patient'} &nbsp;|&nbsp; <strong>ID:</strong> ${record.patientId || 'N/A'}</p>
          </div>

          <div class="section">
            <div class="section-title">Primary Diagnosis / Clinical Findings</div>
            <p class="value" style="font-size: 16px; color: #1d4ed8;">${record.diagnosis || record.title || 'General Medical Assessment'}</p>
          </div>

          <div class="section">
            <div class="section-title">Chief Complaint & Clinical Remarks</div>
            <p class="value">${record.chiefComplaint || record.problemDescription || record.remarks || 'Standard outpatient consultation.'}</p>
          </div>

          <div class="section">
            <div class="section-title">Clinical Report Summary</div>
            <p class="value">${record.reportSummary || record.aiSummary || record.clinicalObservations || 'Clinical review completed. Parameters synchronized.'}</p>
          </div>

          <div class="section">
            <div class="section-title">Treatment Plan & Follow-up</div>
            <p class="value">${record.treatmentPlan || record.followUpInstructions || 'Continue prescribed regimen and follow up as advised.'}</p>
          </div>

          <div class="footer">
            <span>Verified Physician Node: ${user?.doctorId || 'DOC-REGISTRY'}</span>
            <span>Document generated via MediConsult Clinical OS</span>
          </div>

          <script>if (!window.MediConsultNative) { window.print(); setTimeout(() => window.close(), 500); }</script>
        </body>
      </html>
    `;
    printDocument({ title: 'Doctor_Clinical_Record', htmlContent: content });
  };

  // UNIFY ALL DOCTOR RECORDS INTO A SINGLE CHRONOLOGICAL TIMELINE
  const unifiedTimeline = useMemo(() => {
    const list = [];

    // 1. Consultations & OP Tokens
    appointments.forEach((appt) => {
      const rawDate = appt.date || appt.createdAt || new Date();
      const tokenFormatted = appt.tokenNumber ? String(appt.tokenNumber).padStart(3, '0') : '001';

      list.push({
        id: appt._id,
        category: 'consultations',
        typeLabel: appt.tokenNumber ? `OP Token #${tokenFormatted}` : (appt.consultationType || 'Consultation'),
        date: new Date(rawDate),
        title: `Consultation with ${appt.patientName || 'Patient'}`,
        subtitle: `Token #${tokenFormatted} • ${appt.consultationType || 'Online Video OP'} • Patient ID: ${appt.patientId || 'PAT'}`,
        status: appt.status || 'Accepted',
        patientName: appt.patientName,
        patientId: appt.patientId,
        time: appt.time,
        tokenNumber: appt.tokenNumber,
        details: appt.problemDescription || appt.clinicalObservations || 'Clinical OP Consultation',
        rawItem: appt
      });
    });

    // 2. Clinical Diagnoses
    diagnoses.forEach((diag) => {
      const rawDate = diag.consultationDate || diag.createdAt || new Date();
      list.push({
        id: diag._id,
        category: 'diagnoses',
        typeLabel: 'Clinical Diagnosis',
        date: new Date(rawDate),
        title: diag.diagnosis || 'Clinical Assessment',
        subtitle: `Patient: ${diag.patientName || diag.patientId || 'Patient'} (${diag.patientId || 'PAT'}) • ${diag.chiefComplaint || 'Consultation'}`,
        status: 'Documented',
        patientName: diag.patientName,
        patientId: diag.patientId,
        details: diag.reportSummary || diag.treatmentPlan || 'Formal clinical diagnosis record',
        rawItem: diag
      });
    });

    // 3. Prescriptions
    prescriptions.forEach((presc) => {
      const rawDate = presc.createdAt || presc.date || new Date();
      const medCount = presc.medicines?.length || 0;
      list.push({
        id: presc._id,
        category: 'prescriptions',
        typeLabel: 'Prescription & Rx Issue',
        date: new Date(rawDate),
        title: `Prescription: ${medCount} Medication${medCount === 1 ? '' : 's'} for ${presc.patientName || presc.patientId || 'Patient'}`,
        subtitle: `Patient ID: ${presc.patientId || 'PAT'} • Prescribed by Dr. ${presc.doctorName || user?.name || 'Physician'}`,
        status: 'Dispensed',
        patientName: presc.patientName,
        patientId: presc.patientId,
        details: (presc.medicines || []).map(m => `${m.name || m.medicineName} (${m.dosage || m.frequency || 'Standard dose'})`).join(', ') || 'Medication course',
        rawItem: presc
      });
    });

    // 4. Patient Reports & Scans
    reports.forEach((rep) => {
      const rawDate = rep.createdAt || new Date();
      list.push({
        id: rep._id,
        category: 'reports',
        typeLabel: 'Patient Diagnostic Report',
        date: new Date(rawDate),
        title: rep.fileName || rep.category || 'Diagnostic Report',
        subtitle: `Patient: ${rep.patientName || rep.patientId || 'Patient'} • ${rep.category || 'Laboratory'}`,
        status: rep.status || 'Archived',
        patientName: rep.patientName,
        patientId: rep.patientId,
        details: rep.summary || rep.aiSummary || 'Medical report scan archive',
        fileUrl: rep.fileUrl,
        rawItem: rep
      });
    });

    // Sort descending by date (newest first)
    return list.sort((a, b) => b.date.getTime() - a.date.getTime());
  }, [appointments, diagnoses, prescriptions, reports, user?.name]);

  // FILTERED TIMELINE BY TAB, SEARCH, AND DATE PERIOD
  const filteredTimeline = useMemo(() => {
    return unifiedTimeline.filter((item) => {
      // 1. Tab filter
      if (activeTab !== 'all' && item.category !== activeTab) {
        return false;
      }

      // 2. Date period filter
      if (dateFilter === 'today') {
        const todayStr = new Date().toISOString().split('T')[0];
        const itemDateStr = item.date.toISOString().split('T')[0];
        if (itemDateStr !== todayStr) return false;
      } else if (dateFilter === 'week') {
        const sevenDaysAgo = new Date();
        sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
        if (item.date < sevenDaysAgo) return false;
      } else if (dateFilter === 'month') {
        const thirtyDaysAgo = new Date();
        thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
        if (item.date < thirtyDaysAgo) return false;
      } else if (dateFilter === 'year') {
        const oneYearAgo = new Date();
        oneYearAgo.setFullYear(oneYearAgo.getFullYear() - 1);
        if (item.date < oneYearAgo) return false;
      }

      // 3. Multi-field Search Filter
      if (search.trim()) {
        const rawQ = search.toLowerCase().trim();
        // Clean Q of "#" or "token" prefixes for natural number matching
        const cleanQ = rawQ.replace(/^#/, '').replace(/^token\s*/i, '').trim();

        const title = (item.title || '').toLowerCase();
        const subtitle = (item.subtitle || '').toLowerCase();
        const patientName = (item.patientName || '').toLowerCase();
        const patientId = (item.patientId || '').toLowerCase();
        const details = (item.details || '').toLowerCase();
        const typeLabel = (item.typeLabel || '').toLowerCase();
        const status = (item.status || '').toLowerCase();

        // Match Token Number (exact, padded 001, raw 1, or "#001")
        let matchesToken = false;
        if (item.tokenNumber !== undefined && item.tokenNumber !== null) {
          const rawTok = String(item.tokenNumber);
          const padTok = rawTok.padStart(3, '0');
          matchesToken = (
            rawTok === cleanQ ||
            padTok === cleanQ ||
            rawTok.includes(cleanQ) ||
            padTok.includes(cleanQ) ||
            `#${padTok}`.includes(rawQ) ||
            `token #${padTok}`.toLowerCase().includes(rawQ)
          );
        }

        // Match Diagnosis fields
        const diagTerm = (
          item.rawItem?.diagnosis ||
          item.rawItem?.chiefComplaint ||
          item.rawItem?.problemDescription ||
          item.rawItem?.clinicalObservations ||
          item.rawItem?.treatmentPlan ||
          ''
        ).toLowerCase();

        // Match Medicines in prescription records
        let matchesMed = false;
        if (item.rawItem?.medicines && Array.isArray(item.rawItem.medicines)) {
          matchesMed = item.rawItem.medicines.some(m =>
            (m.name || m.medicineName || '').toLowerCase().includes(rawQ) ||
            (m.dosage || '').toLowerCase().includes(rawQ)
          );
        }

        // Match Formatted Date strings (e.g., "15 Oct", "2026", "Oct 15, 2026")
        const dateStr1 = item.date.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' }).toLowerCase();
        const dateStr2 = item.date.toLocaleDateString('en-GB').toLowerCase();
        const matchesDate = dateStr1.includes(rawQ) || dateStr2.includes(rawQ);

        return (
          title.includes(rawQ) ||
          subtitle.includes(rawQ) ||
          patientName.includes(rawQ) ||
          patientId.includes(rawQ) ||
          details.includes(rawQ) ||
          typeLabel.includes(rawQ) ||
          status.includes(rawQ) ||
          diagTerm.includes(rawQ) ||
          matchesToken ||
          matchesMed ||
          matchesDate
        );
      }

      return true;
    });
  }, [unifiedTimeline, activeTab, dateFilter, search]);

  const tabs = [
    { id: 'all', label: 'All History', icon: HistoryIcon, count: unifiedTimeline.length },
    { id: 'consultations', label: 'Consultations & OP', icon: Clock, count: appointments.length },
    { id: 'prescriptions', label: 'Prescriptions', icon: Pill, count: prescriptions.length },
    { id: 'diagnoses', label: 'Diagnoses', icon: ClipboardList, count: diagnoses.length },
    { id: 'reports', label: 'Reports & Scans', icon: FileText, count: reports.length }
  ];

  return (
    <div className={`flex min-h-screen transition-colors duration-500 text-left ${theme === 'dark' ? 'bg-[#050505] text-zinc-300' : 'bg-[#F8FAFC] text-slate-600'}`}>
      <div className="flex-1 flex flex-col overflow-hidden relative">
        <Navbar />
        <main className="p-4 sm:p-6 lg:p-10 pb-32 overflow-y-auto custom-scrollbar relative z-10">

          {/* Header */}
          <header className="mb-8 lg:mb-12 flex flex-col md:flex-row md:items-end justify-between gap-6">
            <div className="text-left">
              <div className="flex items-center gap-2 mb-2">
                <span className="w-2 h-2 rounded-full bg-blue-500 animate-pulse"></span>
                <p className="text-[10px] font-black text-blue-500 uppercase tracking-[0.3em]">
                  Doctor Clinical Registry
                </p>
              </div>
              <h1 className={`text-3xl lg:text-4xl font-black uppercase tracking-tight ${theme === 'dark' ? 'text-white' : 'text-slate-800'}`}>
                Clinical History
              </h1>
              <p className="text-zinc-500 font-bold uppercase text-[10px] tracking-widest mt-1">
                Unified chronological timeline of attended consultations, OP tokens, prescriptions, diagnoses & patient reports
              </p>
            </div>

            {/* Perfect Multi-field Search Bar */}
            <div className={`flex items-center gap-3 px-5 py-3.5 rounded-2xl border transition-all w-full md:w-96 shadow-inner ${
              theme === 'dark'
                ? 'bg-zinc-950/80 border-white/10 focus-within:border-blue-500/50 focus-within:bg-white/5'
                : 'bg-white border-slate-200 focus-within:border-blue-500/40 shadow-sm'
            }`}>
              <Search size={18} className="text-blue-500 shrink-0" />
              <input
                type="text"
                placeholder="SEARCH PATIENT, TOKEN, DIAGNOSIS, MEDICINE..."
                className={`bg-transparent border-none outline-none text-xs font-black w-full uppercase tracking-wider ${
                  theme === 'dark' ? 'text-white placeholder:text-zinc-600' : 'text-slate-800 placeholder:text-slate-400'
                }`}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') setSearch('');
                }}
              />
              {search && (
                <button
                  onClick={() => setSearch('')}
                  className="p-1 text-zinc-500 hover:text-rose-400 rounded-lg hover:bg-white/5 transition-colors"
                  title="Clear Search (Esc)"
                >
                  <X size={15} />
                </button>
              )}
            </div>
          </header>

          {/* Active Search Notification Banner */}
          {search && (
            <div className="mb-6 flex items-center justify-between p-3.5 rounded-2xl bg-blue-500/10 border border-blue-500/20 text-xs font-bold text-blue-400">
              <span className="flex items-center gap-2">
                <Filter size={14} /> Showing records matching: <strong className="text-white uppercase font-black">"{search}"</strong> ({filteredTimeline.length} match{filteredTimeline.length === 1 ? '' : 'es'})
              </span>
              <button
                onClick={() => setSearch('')}
                className="text-[10px] font-black uppercase tracking-wider text-rose-400 hover:text-rose-300 underline"
              >
                Clear Search
              </button>
            </div>
          )}

          {/* Filter Pills & Range Controls */}
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-8 pb-4 border-b border-white/5">
            {/* Category Tabs */}
            <div className="flex flex-wrap items-center gap-2">
              {tabs.map((tab) => {
                const Icon = tab.icon;
                const isActive = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    onClick={() => setActiveTab(tab.id)}
                    className={`px-4 py-2.5 rounded-2xl text-[10px] font-black uppercase tracking-wider flex items-center gap-2 transition-all ${
                      isActive
                        ? 'bg-blue-600 text-white shadow-lg shadow-blue-600/30'
                        : theme === 'dark'
                        ? 'bg-white/5 text-zinc-400 hover:bg-white/10 hover:text-white border border-white/5'
                        : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200 shadow-sm'
                    }`}
                  >
                    <Icon size={14} />
                    <span>{tab.label}</span>
                    <span className={`px-1.5 py-0.5 rounded-full text-[8px] font-black ${
                      isActive ? 'bg-white/20 text-white' : 'bg-white/10 text-zinc-500'
                    }`}>
                      {tab.count}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Date Range Selector */}
            <div className="flex items-center gap-2 self-end sm:self-auto">
              <span className="text-[9px] font-black uppercase tracking-widest text-zinc-500">Period:</span>
              <select
                value={dateFilter}
                onChange={(e) => setDateFilter(e.target.value)}
                className={`px-3 py-2 rounded-xl text-xs font-bold outline-none border transition-all ${
                  theme === 'dark'
                    ? 'bg-zinc-900 border-white/10 text-white'
                    : 'bg-white border-slate-200 text-slate-800'
                }`}
              >
                <option value="all">All Time</option>
                <option value="today">Today</option>
                <option value="week">Last 7 Days</option>
                <option value="month">Last 30 Days</option>
                <option value="year">Last 1 Year</option>
              </select>
            </div>
          </div>

          {/* Timeline Records */}
          {loading ? (
            <div className="py-24 text-center">
              <Loader2 className="animate-spin mx-auto text-blue-500 mb-4" size={40} />
              <p className="text-[10px] font-black uppercase tracking-[0.4em] text-zinc-500">Synchronizing Clinical Timeline...</p>
            </div>
          ) : filteredTimeline.length === 0 ? (
            <div className="py-24 text-center space-y-4">
              <div className="w-16 h-16 rounded-3xl bg-white/5 border border-white/10 flex items-center justify-center mx-auto text-zinc-500">
                <Search size={32} />
              </div>
              <p className="text-base font-black uppercase tracking-wider text-white">
                {search ? `No Records Found Matching "${search}"` : "No Clinical History in this Category"}
              </p>
              <p className="text-xs text-zinc-400 max-w-sm mx-auto">
                {search
                  ? "Try searching with a patient name (e.g. Manikandan), token number (#001), patient ID (PAT1001), or diagnosis."
                  : "Records will appear here as consultations, OP tokens, prescriptions, and diagnoses are conducted."}
              </p>
              {search && (
                <button
                  onClick={() => setSearch('')}
                  className="mt-2 px-5 py-2.5 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-[10px] font-black uppercase tracking-wider transition-all"
                >
                  Clear Search & View All
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-4">
              {filteredTimeline.map((item) => {
                const itemDateStr = item.date.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
                const itemTimeStr = item.time || item.date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

                return (
                  <div
                    key={`${item.category}-${item.id}`}
                    className={`p-6 sm:p-7 rounded-[32px] border transition-all duration-300 group hover:scale-[1.005] ${
                      theme === 'dark'
                        ? 'bg-[#0A0A0B] border-white/5 hover:border-blue-500/30 shadow-lg'
                        : 'bg-white border-slate-100 shadow-sm hover:shadow-xl hover:border-blue-200'
                    }`}
                  >
                    <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6">
                      
                      {/* Left: Icon & Core Info */}
                      <div className="flex items-start gap-4 min-w-0 flex-1">
                        <div className={`w-13 h-13 sm:w-14 sm:h-14 rounded-2xl flex items-center justify-center shrink-0 border shadow-inner ${
                          item.category === 'consultations'
                            ? 'bg-blue-500/10 border-blue-500/20 text-blue-500'
                            : item.category === 'prescriptions'
                            ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-500'
                            : item.category === 'diagnoses'
                            ? 'bg-purple-500/10 border-purple-500/20 text-purple-500'
                            : 'bg-amber-500/10 border-amber-500/20 text-amber-500'
                        }`}>
                          {item.category === 'consultations' && <Clock size={24} />}
                          {item.category === 'prescriptions' && <Pill size={24} />}
                          {item.category === 'diagnoses' && <ClipboardList size={24} />}
                          {item.category === 'reports' && <FileText size={24} />}
                        </div>

                        <div className="text-left min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-[9px] font-black uppercase tracking-widest text-blue-500">
                              {item.typeLabel}
                            </span>
                            <span className="text-zinc-500">•</span>
                            <span className="text-[9px] font-bold text-zinc-500 uppercase tracking-wider flex items-center gap-1">
                              <Calendar size={10} /> {itemDateStr}
                            </span>
                            {itemTimeStr && (
                              <>
                                <span className="text-zinc-500">•</span>
                                <span className="text-[9px] font-bold text-zinc-500 uppercase tracking-wider flex items-center gap-1">
                                  <Clock size={10} /> {itemTimeStr}
                                </span>
                              </>
                            )}
                          </div>

                          <h3 className={`text-base sm:text-lg font-black uppercase tracking-tight truncate ${theme === 'dark' ? 'text-white' : 'text-slate-800'}`}>
                            {item.title}
                          </h3>

                          <p className="text-xs font-bold text-zinc-400 truncate">
                            {item.subtitle}
                          </p>

                          {/* Details snippet */}
                          {item.details && (
                            <p className="text-xs text-zinc-500 line-clamp-2 pt-1 font-medium">
                              {item.details}
                            </p>
                          )}
                        </div>
                      </div>

                      {/* Right: Actions */}
                      <div className="flex items-center gap-2 shrink-0 self-end lg:self-auto flex-wrap">
                        {/* Consultation Actions */}
                        {item.category === 'consultations' && (
                          <>
                            <button
                              onClick={() => setSelectedRecord(item)}
                              className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-[9px] font-black uppercase tracking-wider transition-all flex items-center gap-1.5"
                            >
                              <Eye size={12} /> Details
                            </button>
                            {item.patientId && (
                              <button
                                onClick={() => navigate(`/doctor/patient/${item.patientId}`)}
                                className="px-3 py-2 bg-white/5 hover:bg-white/10 text-zinc-300 border border-white/10 rounded-xl text-[9px] font-black uppercase tracking-wider transition-all flex items-center gap-1"
                              >
                                <User size={12} /> Patient Chart
                              </button>
                            )}
                          </>
                        )}

                        {/* Prescription Actions */}
                        {item.category === 'prescriptions' && (
                          <>
                            <button
                              onClick={() => navigate('/doctor/prescriptions')}
                              className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-[9px] font-black uppercase tracking-wider transition-all flex items-center gap-1.5"
                            >
                              <Pill size={12} /> Rx Registry
                            </button>
                            <button
                              onClick={() => setSelectedRecord(item)}
                              className="px-3 py-2 bg-white/5 hover:bg-white/10 text-zinc-300 border border-white/10 rounded-xl text-[9px] font-black uppercase tracking-wider transition-all"
                            >
                              Inspect
                            </button>
                          </>
                        )}

                        {/* Diagnosis Actions */}
                        {item.category === 'diagnoses' && (
                          <>
                            <button
                              onClick={() => printRecord(item.rawItem)}
                              className="px-4 py-2 bg-purple-600 hover:bg-purple-500 text-white rounded-xl text-[9px] font-black uppercase tracking-wider transition-all flex items-center gap-1.5"
                            >
                              <Printer size={12} /> Print Summary
                            </button>
                            <button
                              onClick={() => setSelectedRecord(item)}
                              className="px-3 py-2 bg-white/5 hover:bg-white/10 text-zinc-300 border border-white/10 rounded-xl text-[9px] font-black uppercase tracking-wider transition-all"
                            >
                              View Notes
                            </button>
                          </>
                        )}

                        {/* Report Actions */}
                        {item.category === 'reports' && (
                          <>
                            <button
                              onClick={() => navigate('/doctor/ai-report', { state: { reportId: item.id } })}
                              className="px-4 py-2 bg-amber-600 hover:bg-amber-500 text-white rounded-xl text-[9px] font-black uppercase tracking-wider transition-all flex items-center gap-1.5"
                            >
                              <Eye size={12} /> Clinical Scan
                            </button>
                            {item.fileUrl && (
                              <a
                                href={`${BACKEND_URL}${item.fileUrl}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="p-2 bg-white/5 hover:bg-white/10 text-zinc-400 hover:text-white border border-white/10 rounded-xl transition-all"
                                title="Open original report scan"
                              >
                                <ExternalLink size={14} />
                              </a>
                            )}
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Record Detail Modal */}
          {selectedRecord && (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-in fade-in duration-300">
              <div className={`w-full max-w-2xl p-8 rounded-[40px] border relative max-h-[90vh] overflow-y-auto custom-scrollbar ${theme === 'dark' ? 'bg-[#0B0B0C] border-white/10 text-zinc-300' : 'bg-white border-slate-200 text-slate-800 shadow-2xl'}`}>
                <button
                  onClick={() => setSelectedRecord(null)}
                  className="absolute top-6 right-6 p-2 rounded-xl text-zinc-400 hover:text-white transition-colors"
                >
                  <X size={18} />
                </button>

                <div className="text-left space-y-6">
                  <div className="flex items-center gap-2">
                    <span className="px-3 py-1 rounded-full text-[9px] font-black uppercase tracking-widest bg-blue-500/10 text-blue-400 border border-blue-500/20">
                      {selectedRecord.typeLabel}
                    </span>
                    <span className="text-[10px] font-bold text-zinc-500">
                      {selectedRecord.date.toLocaleDateString()}
                    </span>
                  </div>

                  <div>
                    <h3 className="text-2xl font-black uppercase tracking-tight text-white">
                      {selectedRecord.title}
                    </h3>
                    <p className="text-xs font-bold text-zinc-400 mt-1">
                      {selectedRecord.subtitle}
                    </p>
                  </div>

                  <div className="p-6 rounded-2xl bg-white/5 border border-white/5 space-y-4">
                    <h4 className="text-[10px] font-black uppercase tracking-widest text-blue-400">
                      Clinical Record Breakdown
                    </h4>
                    <p className="text-sm font-medium leading-relaxed text-zinc-300 whitespace-pre-wrap">
                      {selectedRecord.details || 'No extended remarks recorded.'}
                    </p>
                  </div>

                  {/* Diagnoses specific details */}
                  {selectedRecord.category === 'diagnoses' && selectedRecord.rawItem && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      {selectedRecord.rawItem.chiefComplaint && (
                        <div className="p-4 rounded-xl bg-white/5 border border-white/5">
                          <p className="text-[9px] font-black uppercase text-zinc-500 mb-1">Chief Complaint</p>
                          <p className="text-xs font-bold text-white">{selectedRecord.rawItem.chiefComplaint}</p>
                        </div>
                      )}
                      {selectedRecord.rawItem.treatmentPlan && (
                        <div className="p-4 rounded-xl bg-white/5 border border-white/5">
                          <p className="text-[9px] font-black uppercase text-zinc-500 mb-1">Treatment Plan</p>
                          <p className="text-xs font-bold text-white">{selectedRecord.rawItem.treatmentPlan}</p>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Prescriptions specific list */}
                  {selectedRecord.category === 'prescriptions' && selectedRecord.rawItem?.medicines && (
                    <div className="space-y-2">
                      <p className="text-[10px] font-black uppercase text-zinc-400 tracking-wider">Prescribed Medications</p>
                      <div className="divide-y divide-white/5 border border-white/5 rounded-2xl overflow-hidden">
                        {selectedRecord.rawItem.medicines.map((m, idx) => (
                          <div key={idx} className="p-3 bg-white/5 flex items-center justify-between text-xs">
                            <span className="font-black text-white">{m.name || m.medicineName}</span>
                            <span className="text-zinc-400 font-bold">{m.dosage || m.frequency} • {m.duration || 'Standard'}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="pt-4 border-t border-white/10 flex justify-end gap-3">
                    {selectedRecord.category === 'diagnoses' && (
                      <button
                        onClick={() => printRecord(selectedRecord.rawItem)}
                        className="px-5 py-2.5 bg-purple-600 hover:bg-purple-500 text-white rounded-xl text-[10px] font-black uppercase tracking-wider flex items-center gap-1.5 transition-all"
                      >
                        <Printer size={13} /> Print Summary
                      </button>
                    )}
                    {selectedRecord.patientId && (
                      <button
                        onClick={() => navigate(`/doctor/patient/${selectedRecord.patientId}`)}
                        className="px-5 py-2.5 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-[10px] font-black uppercase tracking-wider flex items-center gap-1.5 transition-all"
                      >
                        <User size={13} /> Patient Chart
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

        </main>
      </div>
    </div>
  );
};

export default DoctorHistory;
