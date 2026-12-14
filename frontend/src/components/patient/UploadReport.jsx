import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import Navbar from '../common/Navbar';
import {
  FileUp, FileText, X, CheckCircle, Loader2, BrainCircuit,
  Trash2, ExternalLink, Sparkles, Stethoscope, Eye, Check, AlertCircle, ArrowRight
} from 'lucide-react';
import { toast } from 'react-hot-toast';
import api, { BACKEND_URL } from '../../utils/api';
import useStore from '../../store/useStore';

const UploadReport = () => {
  const { user, theme } = useStore();
  const navigate = useNavigate();
  const [file, setFile] = useState(null);
  const [selectedCategory, setSelectedCategory] = useState('General');
  const [uploading, setUploading] = useState(false);
  const [analyzingId, setAnalyzingId] = useState(null);
  const [reports, setReports] = useState([]);
  const [loadingReports, setLoadingReports] = useState(true);

  const clinicalCategories = [
    { value: 'General', label: 'Auto-Detect / General Medical Report' },
    { value: 'Blood Tests', label: 'Blood Test (CBC, Lipid, Metabolic)' },
    { value: 'Chest X-ray', label: 'Chest X-Ray' },
    { value: 'Lung CT', label: 'CT Scan (Lung / Abdomen / Thorax)' },
    { value: 'Brain MRI', label: 'MRI Scan (Brain / Spine / Neuro)' },
    { value: 'ECG', label: 'ECG / EKG (Cardiology)' },
    { value: 'Urine Routine & Microscopy', label: 'Urine Analysis & Microscopy' },
    { value: 'Bone Fracture', label: 'Bone X-Ray / Orthopedic Radiography' },
    { value: 'Ultrasound', label: 'Ultrasound Scan' }
  ];

  const fetchReports = async () => {
    const pId = user?.patientId || user?.userId || user?._id;
    if (!pId) {
      setLoadingReports(false);
      return;
    }

    setLoadingReports(true);
    try {
      const { data } = await api.get(`/reports/patient/${pId}`);
      if (Array.isArray(data)) {
        setReports(data);
      } else {
        setReports([]);
      }
    } catch (error) {
      console.error('[SYNC] Error fetching reports:', error);
      if (error.response?.status === 401) {
        toast.error("Session expired. Please log in again.");
      } else {
        toast.error("Archive sync failed. Please check backend connection.");
      }
    } finally {
      setLoadingReports(false);
    }
  };

  useEffect(() => {
    fetchReports();
  }, [user?.patientId, user?.userId, user?._id]);

  const handleFileChange = (e) => {
    const selected = e.target.files[0];
    if (selected) {
      setFile(selected);
    }
  };

  // ADD FILE: Uploads document and saves metadata without triggering automatic analysis
  const handleAddFile = async () => {
    if (!file) return toast.error("Please select a file to add.");

    setUploading(true);
    const formData = new FormData();
    formData.append('report', file);
    formData.append('patientId', user?.patientId || user?.userId || user?._id);
    formData.append('category', selectedCategory);
    formData.append('analyzeNow', 'false');

    try {
      const { data } = await api.post('/reports/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      toast.success("Document added to medical archive successfully!");
      setFile(null);
      fetchReports();
    } catch (error) {
      toast.error(error.response?.data?.message || "Failed to upload report to archive.");
    } finally {
      setUploading(false);
    }
  };

  // ANALYZE FILE: Explicitly runs local clinical ML model pipeline on a stored or selected report
  const handleAnalyzeReport = async (reportId) => {
    setAnalyzingId(reportId);
    try {
      const { data } = await api.post('/reports/process-local', { reportId });
      toast.success("Clinical analysis completed via local processing engine!");
      navigate('/patient/ai-analysis', { state: { reportId } });
    } catch (error) {
      console.error("Local analysis error, navigating to analysis studio:", error);
      navigate('/patient/ai-analysis', { state: { reportId } });
    } finally {
      setAnalyzingId(null);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm("Remove this record from local archive?")) return;

    try {
      await api.delete(`/reports/${id}`);
      toast.success("Record deleted");
      fetchReports();
    } catch (error) {
      toast.error("Failed to delete record");
    }
  };

  const handleClearAll = async () => {
    if (!window.confirm("Are you sure you want to permanently clear all records from your medical archive?")) return;

    try {
      const patientId = user?.patientId || user?.userId || user?._id || 'PAT1001';
      await api.delete(`/reports/patient/${patientId}/clear-all`);
      toast.success("Archive cleared successfully");
      fetchReports();
    } catch (error) {
      toast.error("Failed to clear archive");
    }
  };

  return (
    <div className={`flex min-h-screen transition-colors duration-500 ${theme === 'dark' ? 'bg-[#050505] text-slate-300' : 'bg-[#F8FAFC] text-slate-600'} text-left`}>
      <div className="flex-1 flex flex-col overflow-hidden relative">
        <Navbar />
        <main className="p-8 lg:p-10 pb-32 overflow-y-auto custom-scrollbar">
          <header className="mb-10 text-left">
            <div className="flex items-center gap-3">
              <h1 className={`text-3xl font-black uppercase tracking-tight ${theme === 'dark' ? 'text-white' : 'text-slate-800'}`}>Medical Archive</h1>
              <span className="px-3 py-1 bg-blue-500/10 border border-blue-500/20 text-blue-400 rounded-full text-[9px] font-black uppercase tracking-widest">
                Local Processing Engine
              </span>
            </div>
            <p className="text-zinc-500 uppercase text-[10px] font-black tracking-widest mt-1">
              Store, Organize & Locally Analyze Diagnostic Reports
            </p>
          </header>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            {/* Add File Column */}
            <div className="lg:col-span-4">
              <div className={`p-8 rounded-[40px] border flex flex-col items-center text-center transition-all duration-500 ${theme === 'dark' ? 'bg-[#0A0A0A] border-white/5 shadow-2xl' : 'bg-white border-slate-100 shadow-xl'}`}>
                <div className={`w-20 h-20 rounded-[32px] flex items-center justify-center mb-6 border shadow-inner ${theme === 'dark' ? 'bg-blue-600/10 border-blue-500/20 text-blue-400' : 'bg-blue-50 border-blue-100 text-blue-600'}`}>
                  <FileUp size={32} />
                </div>
                <h3 className={`text-xl font-black uppercase tracking-tight mb-2 ${theme === 'dark' ? 'text-white' : 'text-slate-800'}`}>Add Report</h3>
                <p className="text-slate-500 text-xs mb-8 font-bold uppercase tracking-widest">PDF, JPG, PNG Diagnostic Documents</p>

                <input type="file" id="file-input" className="hidden" onChange={handleFileChange} accept=".pdf,.jpg,.jpeg,.png" />

                {file ? (
                  <div className={`w-full p-4 rounded-3xl flex items-center justify-between mb-6 border transition-all ${theme === 'dark' ? 'bg-white/5 border-white/5' : 'bg-slate-50 border-slate-100'}`}>
                    <div className="flex items-center gap-3 overflow-hidden">
                      <FileText className="w-5 h-5 text-blue-500 shrink-0" />
                      <span className="text-[10px] font-black uppercase tracking-widest truncate">{file.name}</span>
                    </div>
                    <button onClick={() => setFile(null)} className="p-2 hover:bg-red-500/10 rounded-xl transition-all"><X className="w-4 h-4 text-red-500" /></button>
                  </div>
                ) : (
                  <label htmlFor="file-input" className="w-full py-5 border-2 border-dashed border-blue-600/40 hover:border-blue-500 text-blue-500 rounded-[24px] font-black text-[10px] uppercase tracking-[0.2em] cursor-pointer hover:bg-blue-600/5 transition-all mb-6 flex flex-col items-center justify-center gap-2">
                    <FileUp size={24} />
                    <span>Choose File to Upload</span>
                  </label>
                )}

                {/* Patient-Friendly Category Selector without technical ML model names */}
                <div className="w-full text-left mb-6">
                  <label className="text-[10px] font-black uppercase tracking-widest text-zinc-400 block mb-2">
                    Report Category:
                  </label>
                  <select
                    value={selectedCategory}
                    onChange={(e) => setSelectedCategory(e.target.value)}
                    className={`w-full p-4 rounded-2xl text-xs font-bold outline-none border transition-all ${
                      theme === 'dark'
                        ? 'bg-zinc-900 border-white/10 text-white focus:border-blue-500'
                        : 'bg-slate-50 border-slate-200 text-slate-800 focus:border-blue-500'
                    }`}
                  >
                    {clinicalCategories.map((c) => (
                      <option key={c.value} value={c.value}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Action 1: Add File (Saves original file and metadata without auto-analyzing) */}
                <button
                  onClick={handleAddFile}
                  disabled={!file || uploading}
                  className="w-full bg-blue-600 hover:bg-blue-500 text-white py-4 rounded-[22px] font-black text-[10px] uppercase tracking-[0.2em] shadow-xl shadow-blue-600/30 disabled:opacity-30 transition-all flex items-center justify-center gap-3 mb-3"
                >
                  {uploading ? (
                    <><Loader2 className="w-4 h-4 animate-spin" /> Saving to Archive...</>
                  ) : (
                    <><FileUp size={16}/> Add File to Archive</>
                  )}
                </button>

                <p className="text-[9px] text-zinc-500 font-bold uppercase tracking-wider text-center">
                  Original file is securely preserved. You can analyze it anytime.
                </p>
              </div>
            </div>

            {/* Archive Timeline Column */}
            <div className="lg:col-span-8">
              <div className={`rounded-[56px] border shadow-2xl overflow-hidden transition-all duration-500 ${theme === 'dark' ? 'bg-[#0A0A0A] border-white/5' : 'bg-white border-slate-100'}`}>
                <div className={`p-8 border-b flex justify-between items-center ${theme === 'dark' ? 'border-white/5 bg-white/5' : 'border-slate-50 bg-slate-50/50'}`}>
                  <h3 className={`font-black uppercase tracking-[0.2em] text-xs ${theme === 'dark' ? 'text-white' : 'text-slate-800'}`}>Archive Timeline</h3>
                  <div className="flex items-center gap-3">
                    {reports?.length > 0 && (
                      <button 
                        onClick={handleClearAll} 
                        className="text-[10px] font-black uppercase tracking-wider text-rose-500 hover:text-rose-400 flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-500/10 border border-rose-500/20 transition-all hover:bg-rose-500/20"
                      >
                        <Trash2 size={12} /> Clear Archive
                      </button>
                    )}
                    <button onClick={fetchReports} className="text-[10px] font-black uppercase tracking-[0.3em] text-blue-500 hover:text-blue-400 transition-all flex items-center gap-2">
                      <Loader2 className={`w-3.5 h-3.5 ${loadingReports ? 'animate-spin' : ''}`} /> Refresh
                    </button>
                  </div>
                </div>

                <div className="p-4 space-y-4">
                  {loadingReports ? (
                    <div className="py-20 text-center flex flex-col items-center">
                       <Loader2 className="w-10 h-10 animate-spin text-blue-600/20 mb-4" />
                       <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Scanning Local Archive...</p>
                    </div>
                  ) : reports?.length === 0 ? (
                    <div className="py-20 text-center space-y-3">
                       <FileText size={48} className="mx-auto text-zinc-600/40" />
                       <p className="text-[10px] font-black text-slate-500 uppercase tracking-[0.4em]">No medical records found in archive.</p>
                       <p className="text-xs text-zinc-500">Upload a report using the form on the left.</p>
                    </div>
                  ) : (
                    reports.map((report) => {
                      const isAnalyzed = report.status === 'Analyzed' || Boolean(report.mlInferenceResult) || Boolean(report.structuredResults?.length);
                      const isCurrentlyAnalyzing = analyzingId === report._id;

                      return (
                        <div key={report._id} className={`p-6 rounded-[32px] border flex flex-col md:flex-row md:items-center justify-between gap-4 transition-all group ${theme === 'dark' ? 'bg-zinc-900/50 border-white/5 hover:border-blue-500/30' : 'bg-white border-slate-100 hover:border-blue-200 shadow-sm'}`}>
                          <div className="flex items-center gap-5 min-w-0">
                            <div className={`w-14 h-14 rounded-2xl flex items-center justify-center border shadow-inner shrink-0 ${theme === 'dark' ? 'bg-[#0A0A0A] border-white/5 text-zinc-600 group-hover:text-blue-500' : 'bg-slate-50 border-slate-50 text-slate-400 group-hover:text-blue-600'}`}>
                              <FileText size={28} />
                            </div>
                            <div className="text-left min-w-0">
                              <p className={`text-sm font-black uppercase tracking-tight truncate ${theme === 'dark' ? 'text-slate-200' : 'text-slate-800'}`}>{report.fileName}</p>
                              
                              <div className="flex flex-wrap items-center gap-2 mt-1">
                                <span className="text-[9px] font-bold text-slate-500 uppercase tracking-widest">
                                  {new Date(report.createdAt).toLocaleDateString()} • {report.category || 'General'}
                                </span>

                                {/* Status Badge */}
                                <span className={`px-2 py-0.5 rounded-full text-[8px] font-black uppercase tracking-wider border ${
                                  isAnalyzed
                                    ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                                    : 'bg-amber-500/10 text-amber-400 border-amber-500/20'
                                }`}>
                                  {isAnalyzed ? 'Analyzed' : 'Pending Analysis'}
                                </span>
                              </div>

                              {/* Document Badges */}
                              {report.documentBadges && report.documentBadges.length > 0 && (
                                <div className="flex flex-wrap gap-1.5 mt-2">
                                  {report.documentBadges.slice(0, 3).map((b, bIdx) => (
                                    <span key={bIdx} className="px-2 py-0.5 rounded-lg bg-blue-500/10 text-blue-400 text-[8px] font-black uppercase">
                                      {b.icon} {b.name}
                                    </span>
                                  ))}
                                  {report.documentBadges.length > 3 && (
                                    <span className="px-2 py-0.5 rounded-lg bg-white/5 text-zinc-400 text-[8px] font-black">
                                      +{report.documentBadges.length - 3} more
                                    </span>
                                  )}
                                </div>
                              )}

                              {/* Clinical Risk Summary if analyzed */}
                              {report.mlInferenceResult && (
                                <div className="flex flex-wrap gap-1.5 mt-2">
                                  <span className={`px-2 py-0.5 rounded-lg text-[8px] font-black uppercase border ${
                                    (report.mlInferenceResult.riskLevel || '').toUpperCase() === 'HIGH'
                                      ? 'bg-rose-500/10 text-rose-400 border-rose-500/20'
                                      : (report.mlInferenceResult.riskLevel || '').toUpperCase() === 'MEDIUM'
                                      ? 'bg-amber-500/10 text-amber-400 border-amber-500/20'
                                      : 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                                  }`}>
                                    {report.mlInferenceResult.riskLevel || 'Low'} Risk
                                  </span>
                                  <span className={`px-2 py-0.5 rounded-lg text-[8px] font-black uppercase border ${
                                    report.mlInferenceResult.doctorReviewStatus === 'VERIFIED'
                                      ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                                      : 'bg-zinc-800/80 text-zinc-400 border-white/5'
                                  }`}>
                                    {report.mlInferenceResult.doctorReviewStatus === 'VERIFIED' ? '✓ Verified by Doctor' : '⏳ Pending Doctor Review'}
                                  </span>
                                </div>
                              )}
                            </div>
                          </div>

                          {/* Action Buttons: Explicit Analyze File vs View Analysis */}
                          <div className="flex items-center gap-2 shrink-0 justify-end">
                            {isAnalyzed ? (
                              <button
                                onClick={() => navigate('/patient/ai-analysis', { state: { reportId: report._id } })}
                                className="px-5 py-2.5 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-[9px] font-black uppercase tracking-widest shadow-xl shadow-blue-500/20 transition-all active:scale-95 flex items-center gap-1.5"
                              >
                                <Eye size={12} /> View Analysis
                              </button>
                            ) : (
                              <button
                                onClick={() => handleAnalyzeReport(report._id)}
                                disabled={isCurrentlyAnalyzing}
                                className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-[9px] font-black uppercase tracking-widest shadow-xl shadow-emerald-500/20 transition-all active:scale-95 flex items-center gap-1.5 disabled:opacity-50"
                              >
                                {isCurrentlyAnalyzing ? (
                                  <><Loader2 size={12} className="animate-spin" /> Analyzing...</>
                                ) : (
                                  <><Sparkles size={12} /> Analyze File</>
                                )}
                              </button>
                            )}

                            {/* View/Download Original File */}
                            {report.fileUrl && (
                              <a
                                href={`${BACKEND_URL}${report.fileUrl}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                title="View original uploaded file"
                                className={`p-2.5 rounded-xl transition-all border ${
                                  theme === 'dark'
                                    ? 'bg-white/5 border-white/10 text-zinc-400 hover:text-blue-400 hover:border-blue-500/30'
                                    : 'bg-slate-50 border-slate-200 text-slate-500 hover:text-blue-600'
                                }`}
                              >
                                <ExternalLink size={16} />
                              </a>
                            )}

                            {/* Delete File */}
                            <button
                              onClick={() => handleDelete(report._id)}
                              title="Delete record"
                              className={`p-2.5 rounded-xl transition-all border ${
                                theme === 'dark'
                                  ? 'bg-white/5 border-white/10 text-zinc-500 hover:text-rose-400 hover:border-rose-500/30'
                                  : 'bg-slate-50 border-slate-200 text-slate-400 hover:text-rose-600'
                              }`}
                            >
                              <Trash2 size={16} />
                            </button>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
};

export default UploadReport;
