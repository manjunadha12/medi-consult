import React, { useState, useEffect } from 'react';
import Sidebar from '../common/Sidebar';
import Navbar from '../common/Navbar';
import { Star, Search, CheckCircle, Flag, Trash2, Loader2, User as UserIcon } from 'lucide-react';
import useStore from '../../store/useStore';
import api from '../../utils/api';
import { toast } from 'react-hot-toast';

const DoctorReviews = () => {
  const { theme } = useStore();
  const [reviews, setReviews] = useState([]);
  const [stats, setStats] = useState({ total: 0, published: 0, pending: 0, flagged: 0, avgRating: '0.0' });
  const [statusFilter, setStatusFilter] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);

  const fetchReviews = async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/admin/reviews');
      if (data?.success) {
        setReviews(data.reviews || []);
        if (data.stats) setStats(data.stats);
      }
    } catch (err) {
      console.error('[ADMIN_REVIEWS_ERR]', err);
      toast.error('Failed to load patient reviews');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReviews();
  }, []);

  const handleStatusChange = async (reviewObj, nextStatus) => {
    const id = reviewObj._id || reviewObj.reviewId;
    try {
      await api.put(`/admin/reviews/${id}/status`, { status: nextStatus });
      toast.success(`Review updated to ${nextStatus}`);
      fetchReviews();
    } catch (err) {
      toast.error('Failed to update review status');
    }
  };

  const handleDelete = async (reviewObj) => {
    const id = reviewObj._id || reviewObj.reviewId;
    try {
      await api.delete(`/admin/reviews/${id}`);
      toast.success('Review deleted');
      fetchReviews();
    } catch (err) {
      toast.error('Failed to delete review');
    }
  };

  const filteredReviews = reviews.filter((r) => {
    const matchesStatus = statusFilter === 'All' || r.status === statusFilter;
    const q = searchQuery.toLowerCase();
    const matchesSearch =
      !q ||
      (r.doctorName || '').toLowerCase().includes(q) ||
      (r.patientName || '').toLowerCase().includes(q) ||
      (r.doctorId || '').toLowerCase().includes(q) ||
      (r.reviewComment || '').toLowerCase().includes(q);
    return matchesStatus && matchesSearch;
  });

  return (
    <div className={`flex min-h-screen transition-colors duration-500 text-left ${theme === 'dark' ? 'bg-[#050505] text-zinc-300' : 'bg-[#F8FAFC] text-slate-600'}`}>
      <Sidebar role="admin" />
      <div className="flex-1 flex flex-col overflow-hidden relative">
        <Navbar />
        <main className="flex-1 overflow-y-auto p-6 space-y-8 custom-scrollbar relative z-10">

          <header className="flex flex-col sm:flex-row justify-between items-start sm:items-end gap-6">
            <div className="text-left">
              <h1 className={`text-2xl font-black uppercase tracking-tight ${theme === 'dark' ? 'text-white' : 'text-slate-800'}`}>Doctor Feedback & Reviews</h1>
              <p className="text-slate-500 font-medium mt-1">Moderate patient testimonials and maintain hospital standards</p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <div className={`flex items-center gap-2 px-4 py-2 rounded-2xl border ${theme === 'dark' ? 'bg-[#0A0A0F] border-white/10' : 'bg-white border-slate-200'}`}>
                <Search size={15} className="text-zinc-500" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search doctor, patient..."
                  className="bg-transparent outline-none text-xs font-bold w-40 sm:w-52"
                />
              </div>
              <div className={`p-1 rounded-2xl border shadow-sm flex transition-all duration-500 ${theme === 'dark' ? 'bg-[#0A0A0F] border-white/5' : 'bg-white border-slate-100'}`}>
                {['All', 'Published', 'Pending', 'Flagged'].map((tab) => (
                  <button
                    key={tab}
                    onClick={() => setStatusFilter(tab)}
                    className={`px-4 py-2 rounded-xl font-bold text-xs transition-all ${
                      statusFilter === tab
                        ? 'bg-blue-600 text-white shadow'
                        : 'text-slate-400 hover:bg-white/5'
                    }`}
                  >
                    {tab}
                  </button>
                ))}
              </div>
            </div>
          </header>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
            {[
              { label: 'Avg Rating', val: stats.avgRating || '0.0', icon: Star, color: 'text-amber-500', bg: 'bg-amber-50' },
              { label: 'Total Reviews', val: String(stats.total ?? 0), icon: UserIcon, color: 'text-blue-600', bg: 'bg-blue-50' },
              { label: 'Published', val: String(stats.published ?? 0), icon: CheckCircle, color: 'text-emerald-600', bg: 'bg-emerald-50' },
              { label: 'Flagged', val: String(stats.flagged ?? 0), icon: Flag, color: 'text-red-600', bg: 'bg-red-50' },
            ].map((stat, i) => (
              <div key={i} className={`p-5 rounded-3xl border transition-all duration-500 ${theme === 'dark' ? 'bg-[#0E0E12]/90 border-white/5' : 'bg-white border-slate-100 shadow-sm'}`}>
                <div className="flex items-center gap-4">
                  <div className={`w-12 h-12 rounded-2xl flex items-center justify-center transition-all ${theme === 'dark' ? 'bg-white/5' : stat.bg} ${stat.color}`}>
                    <stat.icon size={24} />
                  </div>
                  <div className="text-left">
                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{stat.label}</p>
                    <h3 className={`text-xl font-black ${theme === 'dark' ? 'text-white' : 'text-slate-800'}`}>{stat.val}</h3>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className={`rounded-[40px] border shadow-sm overflow-hidden transition-all duration-500 ${theme === 'dark' ? 'bg-[#0E0E12]/90 border-white/5' : 'bg-white border-slate-100'}`}>
            <div className="overflow-x-auto">
              {loading ? (
                <div className="py-16 text-center">
                  <Loader2 className="animate-spin mx-auto text-blue-500 mb-3" size={28} />
                  <p className="text-[10px] font-black uppercase tracking-widest text-zinc-500">Loading Reviews...</p>
                </div>
              ) : (
                <table className="w-full text-left">
                  <thead className={`text-[10px] font-black uppercase tracking-widest ${theme === 'dark' ? 'bg-white/5 text-zinc-500' : 'bg-slate-50/30 text-gray-400'}`}>
                    <tr className={theme === 'dark' ? 'border-b border-white/5' : 'border-b border-slate-100'}>
                      <th className="px-8 py-5">Review ID</th>
                      <th className="px-8 py-5">Doctor / Patient</th>
                      <th className="px-8 py-5">Rating & Feedback</th>
                      <th className="px-8 py-5 text-center">Status</th>
                      <th className="px-8 py-5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className={`divide-y text-sm font-bold ${theme === 'dark' ? 'divide-white/5 text-zinc-300' : 'divide-slate-50 text-gray-700'}`}>
                    {filteredReviews.length > 0 ? filteredReviews.map((r) => (
                      <tr key={r._id || r.reviewId} className={`transition-all ${theme === 'dark' ? 'hover:bg-white/5' : 'hover:bg-slate-50/50'}`}>
                        <td className="px-8 py-6 text-blue-500 font-black text-xs">
                          #{r.reviewId || r._id?.slice(-6)}
                          <p className="text-[9px] text-zinc-500 font-bold mt-0.5">{new Date(r.createdAt || r.reviewDate || Date.now()).toLocaleDateString()}</p>
                        </td>
                        <td className="px-8 py-6 text-left">
                          <p className={theme === 'dark' ? 'text-white' : 'text-slate-800'}>{r.doctorName || r.doctorId}</p>
                          <p className="text-[10px] text-slate-400 font-black uppercase">BY {r.patientName || r.patientId}</p>
                        </td>
                        <td className="px-8 py-6 max-w-md text-left">
                          <div className="flex gap-0.5 text-amber-400 mb-2">
                            {[...Array(Math.max(1, Math.min(5, Math.round(r.rating || 5))))].map((_, i) => (
                              <Star key={i} size={12} fill="currentColor" />
                            ))}
                          </div>
                          <p className={`text-xs italic font-medium leading-relaxed ${theme === 'dark' ? 'text-zinc-400' : 'text-slate-500'}`}>"{r.reviewComment || 'No comment'}"</p>
                        </td>
                        <td className="px-8 py-6 text-center">
                          <span className={`px-3 py-1 rounded-lg text-[10px] uppercase font-black tracking-widest ${
                            r.status === 'Published'
                              ? 'bg-emerald-500/10 text-emerald-500 border border-emerald-500/20'
                              : r.status === 'Flagged'
                              ? 'bg-rose-500/10 text-rose-500 border border-rose-500/20'
                              : 'bg-amber-500/10 text-amber-500 border border-amber-500/20'
                          }`}>{r.status || 'Published'}</span>
                        </td>
                        <td className="px-8 py-6 text-right">
                          <div className="flex justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => handleStatusChange(r, 'Published')}
                              title="Publish review"
                              className={`p-2 rounded-xl transition-all ${theme === 'dark' ? 'bg-white/5 text-emerald-400 hover:bg-emerald-500/10' : 'bg-emerald-50 text-emerald-600 hover:bg-emerald-100'}`}
                            >
                              <CheckCircle size={18} />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleStatusChange(r, 'Flagged')}
                              title="Flag review"
                              className={`p-2 rounded-xl transition-all ${theme === 'dark' ? 'bg-white/5 text-amber-400 hover:bg-amber-500/10' : 'bg-amber-50 text-amber-600 hover:bg-amber-100'}`}
                            >
                              <Flag size={18} />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDelete(r)}
                              title="Delete review"
                              className={`p-2 rounded-xl transition-all ${theme === 'dark' ? 'bg-white/5 text-rose-400 hover:bg-rose-500/10' : 'bg-rose-50 text-rose-600 hover:bg-rose-100'}`}
                            >
                              <Trash2 size={18} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    )) : (
                      <tr>
                        <td colSpan={5} className="px-8 py-14 text-center text-xs font-black uppercase tracking-widest text-zinc-500">
                          No patient reviews found
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              )}
            </div>
          </div>

        </main>
      </div>
    </div>
  );
};

export default DoctorReviews;
