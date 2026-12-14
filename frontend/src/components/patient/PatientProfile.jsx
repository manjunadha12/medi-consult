import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import useStore from '../../store/useStore';
import Navbar from '../common/Navbar';
import ClinicalDatePicker from '../common/ClinicalDatePicker';
import api, { BACKEND_URL } from '../../utils/api';
import {
  User, Mail, Phone as PhoneIcon, MapPin, Droplet, AlertCircle, Edit2, Save, X,
  Loader2, Shield, Camera, Lock, Eye, EyeOff, Key, Calendar, Briefcase,
  CreditCard, Users
} from 'lucide-react';
import { toast } from 'react-hot-toast';

const PatientProfile = () => {
  const { user, setUser, theme } = useStore();
  const navigate = useNavigate();
  const [isEditing, setIsEditing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [oldPassword, setOldPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [updatingPw, setUpdatingPw] = useState(false);
  const [showOldPw, setShowOldPw] = useState(false);
  const [showNewPw, setShowNewPw] = useState(false);

  const [profile, setProfile] = useState({
    name: '',
    email: '',
    phone: '',
    dob: '',
    age: '',
    gender: '',
    bloodGroup: '',
    address: '',
    guardianName: '',
    guardianPhone: '',
    profession: '',
    aadhaarNumber: '',
    profilePicture: '',
    allergies: [],
    medicalHistory: []
  });

  const fileInputRef = React.useRef(null);

  useEffect(() => {
    fetchProfile();
  }, []);

  const formatDobDisplay = (dobVal) => {
    if (!dobVal) return 'Not provided';
    // Convert YYYY-MM-DD -> dd-mm-yyyy
    if (/^\d{4}-\d{2}-\d{2}/.test(dobVal)) {
      const [y, m, d] = dobVal.slice(0, 10).split('-');
      return `${d}-${m}-${y}`;
    }
    return dobVal;
  };

  const toDateInputValue = (dobVal) => {
    if (!dobVal) return '';
    if (/^\d{4}-\d{2}-\d{2}/.test(dobVal)) return dobVal.slice(0, 10);
    if (/^\d{2}-\d{2}-\d{4}$/.test(dobVal)) {
      const [d, m, y] = dobVal.split('-');
      return `${y}-${m}-${d}`;
    }
    return '';
  };

  const formatAadhaar = (val) => {
    if (!val) return 'Not provided';
    const digits = String(val).replace(/\D/g, '');
    if (digits.length === 12) {
      return `${digits.slice(0, 4)} ${digits.slice(4, 8)} ${digits.slice(8, 12)}`;
    }
    return val;
  };

  const handleDobChange = (dobValue) => {
    if (!dobValue) {
      setProfile(prev => ({ ...prev, dob: '' }));
      return;
    }
    const dobDate = new Date(dobValue);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    if (dobDate > today) {
      toast.error('Date of Birth cannot be in the future');
      return;
    }
    let ageYears = today.getFullYear() - dobDate.getFullYear();
    const m = today.getMonth() - dobDate.getMonth();
    if (m < 0 || (m === 0 && today.getDate() < dobDate.getDate())) {
      ageYears--;
    }
    setProfile(prev => ({
      ...prev,
      dob: dobValue,
      age: ageYears >= 0 ? String(ageYears) : prev.age
    }));
  };

  const handleUpdatePassword = async () => {
    if (!oldPassword || !newPassword) {
      return toast.error('Please enter current and new passwords');
    }
    if (newPassword.length < 6) {
      return toast.error('New password must be at least 6 characters');
    }
    setUpdatingPw(true);
    try {
      const { data } = await api.put('/auth/change-password', {
        currentPassword: oldPassword,
        newPassword: newPassword
      });
      toast.success(data.message || 'Password updated successfully');
      setOldPassword('');
      setNewPassword('');
    } catch (err) {
      const resData = err.response?.data;
      if (resData?.requiresRecovery) {
        if (window.confirm(`${resData.message}\n\nClick OK to send Password Reset OTP to ${resData.email}.`)) {
          try {
            await api.post('/auth/forgot-password/request-otp', { identifier: resData.email });
            toast.success("Password reset OTP sent to your email!");
            navigate('/forgot-password');
          } catch (otpErr) {
            toast.error(otpErr.response?.data?.message || 'Failed to send reset OTP');
          }
        }
      } else {
        toast.error(resData?.message || 'Password update failed');
      }
    } finally {
      setUpdatingPw(false);
    }
  };

  const fetchProfile = async () => {
    const profileId = user?.patientId || user?.userId || user?._id;
    if (!profileId || profileId === 'undefined') {
      console.error("[PROFILE_SYNC_ERR] Invalid User ID Node:", user);
      toast.error("Identity node desynchronized. Please re-login.");
      setLoading(false);
      return;
    }

    try {
      const { data } = await api.get(`/patients/profile/${profileId}`);
      setProfile({
        name: data.name || '',
        email: data.email || '',
        phone: data.phone || '',
        dob: data.dob || '',
        age: data.age ?? '',
        gender: data.gender || '',
        bloodGroup: data.bloodGroup || '',
        address: data.address || '',
        guardianName: data.guardianName || data.emergencyContact?.name || '',
        guardianPhone: data.guardianPhone || data.emergencyContact?.phone || '',
        profession: data.profession || '',
        aadhaarNumber: data.aadhaarNumber || '',
        profilePicture: data.profilePicture || '',
        allergies: data.allergies || [],
        medicalHistory: data.medicalHistory || []
      });
    } catch (error) {
      console.error("[PROFILE_FETCH_ERR]", error.response?.status, error.response?.data || error.message);
      toast.error(`Failed to load profile: ${error.response?.data?.message || error.message}`);
    } finally {
      setLoading(false);
    }
  };

  const handleUpdate = async () => {
    const cleanName = (profile.name || '').trim();
    if (!/^[A-Za-z\s]{2,50}$/.test(cleanName)) {
      return toast.error("Full Name must contain letters and spaces only (min 2 characters)");
    }
    if (profile.phone && !/^\d{10}$/.test(profile.phone.trim())) {
      return toast.error("Mobile Number must be exactly 10 digits");
    }
    if (profile.guardianPhone && !/^\d{10}$/.test(profile.guardianPhone.trim())) {
      return toast.error("Guardian Phone must be exactly 10 digits");
    }
    if (profile.aadhaarNumber && !/^\d{12}$/.test(profile.aadhaarNumber.trim())) {
      return toast.error("Aadhaar Card Number must be exactly 12 digits");
    }

    setSaving(true);
    try {
      const profileId = user?.patientId || user?.userId || user?._id;
      const { data } = await api.put(`/patients/profile/${profileId}`, {
        ...profile,
        name: cleanName
      });
      if (data?.profile) {
        setProfile(prev => ({ ...prev, ...data.profile }));
      }
      toast.success("Profile updated!");
      setIsEditing(false);
      setUser({ ...user, name: cleanName, profilePicture: profile.profilePicture });
    } catch (error) {
      toast.error(error.response?.data?.message || "Update failed");
    } finally {
      setSaving(false);
    }
  };

  const handleAvatarUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const formData = new FormData();
    formData.append('avatar', file);

    setUploading(true);
    try {
      const uploadURL = `/patients/upload-avatar`;
      const { data } = await api.post(uploadURL, formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      const updatedProfile = { ...profile, profilePicture: data.url };
      setProfile(updatedProfile);
      if (!isEditing) {
        const profileId = user?.patientId || user?.userId || user?._id;
        await api.put(`/patients/profile/${profileId}`, updatedProfile);
        setUser({ ...user, profilePicture: data.url });
        toast.success("Identity visual synchronized");
      }
    } catch (err) {
      console.error("[AVATAR_UPLOAD_ERR]", err);
      const errorMsg = err.response?.data?.message || err.message || "Handshake failed during upload";
      toast.error(`Upload Failed: ${errorMsg}`);
    } finally {
      setUploading(false);
    }
  };

  if (loading) return (
    <div className={`flex h-screen items-center justify-center ${theme === 'dark' ? 'bg-[#050505]' : 'bg-[#F8FAFC]'}`}>
      <Loader2 className="w-10 h-10 animate-spin text-blue-600" />
    </div>
  );

  return (
    <div className={`flex min-h-screen transition-colors duration-500 ${theme === 'dark' ? 'bg-[#050505] text-slate-300' : 'bg-[#F8FAFC] text-slate-600'}`}>
      <div className="flex-1 flex flex-col overflow-hidden relative">
        <Navbar />
        <main className="p-4 sm:p-6 lg:p-10 pb-32 overflow-y-auto custom-scrollbar">
          <header className="mb-8 sm:mb-10 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-6 px-2 sm:px-4">
            <div className="text-left">
              <h1 className={`text-2xl sm:text-3xl font-black uppercase tracking-tight ${theme === 'dark' ? 'text-white' : 'text-slate-800'}`}>Personal Profile</h1>
              <p className="text-zinc-500 uppercase text-[8px] sm:text-[10px] font-black tracking-widest mt-1">Archive Identity Management</p>
            </div>
            {!isEditing ? (
              <button
                onClick={() => setIsEditing(true)}
                className="w-full sm:w-auto bg-blue-600 text-white px-8 py-3 rounded-xl sm:rounded-2xl font-black text-[10px] uppercase tracking-widest shadow-xl shadow-blue-500/20 flex items-center justify-center gap-3 hover:bg-blue-500 transition-all active:scale-95"
              >
                <Edit2 size={16} /> Edit Profile
              </button>
            ) : (
              <div className="flex gap-2 w-full sm:w-auto">
                <button
                  onClick={() => { setIsEditing(false); fetchProfile(); }}
                  className={`flex-1 sm:flex-none flex items-center justify-center gap-2 px-6 py-3 rounded-xl sm:rounded-2xl font-black text-[10px] uppercase tracking-widest border transition-all ${theme === 'dark' ? 'border-white/10 text-zinc-500 hover:text-white' : 'border-slate-200 text-slate-500 hover:bg-slate-50'}`}
                >
                  <X size={16} /> Cancel
                </button>
                <button
                  onClick={handleUpdate}
                  disabled={saving}
                  className="flex-1 sm:flex-none bg-blue-600 text-white px-8 py-3 rounded-xl sm:rounded-2xl font-black text-[10px] uppercase tracking-widest shadow-xl shadow-blue-500/20 flex items-center justify-center gap-3 hover:bg-blue-500 transition-all active:scale-95"
                >
                  {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save size={16} />}
                  Save
                </button>
              </div>
            )}
          </header>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 lg:gap-10">
            {/* LEFT COLUMN: Identity Card & Contact Hub */}
            <div className="lg:col-span-1 space-y-6 sm:space-y-8">
              <div className={`p-6 sm:p-8 rounded-[32px] sm:rounded-[48px] border shadow-xl text-center relative overflow-hidden transition-all duration-500 ${theme === 'dark' ? 'bg-[#0A0A0A] border-white/5 shadow-black/60' : 'bg-white border-slate-100'}`}>
                <div className="absolute top-0 right-0 w-32 h-32 bg-blue-600/5 rounded-full -mr-16 -mt-16 blur-3xl"></div>
                <div className="relative w-24 h-24 sm:w-28 sm:h-28 mx-auto mb-6 group/avatar">
                  <div className={`w-full h-full rounded-[32px] sm:rounded-[40px] flex items-center justify-center text-white text-2xl sm:text-3xl font-black shadow-2xl overflow-hidden border-2 border-white/5 ${!profile.profilePicture ? 'bg-blue-600' : ''}`}>
                    {profile.profilePicture ? (
                      <img src={`${BACKEND_URL}${profile.profilePicture}`} alt={profile.name} className="w-full h-full object-cover" />
                    ) : (
                      profile.name?.charAt(0)
                    )}
                  </div>
                  <button
                    onClick={() => fileInputRef.current?.click()}
                    className="absolute -bottom-2 -right-2 w-10 h-10 bg-blue-600 rounded-2xl flex items-center justify-center text-white shadow-xl hover:bg-blue-500 transition-all active:scale-90 border-4 border-[#0A0A0A]"
                  >
                    {uploading ? <Loader2 size={16} className="animate-spin" /> : <Camera size={16} />}
                  </button>
                  <input
                    type="file"
                    ref={fileInputRef}
                    className="hidden"
                    onChange={handleAvatarUpload}
                    accept="image/*"
                  />
                </div>
                {isEditing ? (
                  <div className="space-y-1">
                    <label className="text-[8px] font-black text-zinc-500 uppercase tracking-widest block">Full Name (Letters only)</label>
                    <input
                      type="text"
                      value={profile.name}
                      onChange={(e) => setProfile({ ...profile, name: e.target.value.replace(/[^a-zA-Z\s]/g, '') })}
                      className={`text-lg sm:text-xl font-black text-center border-b outline-none w-full bg-transparent uppercase tracking-tight transition-colors ${theme === 'dark' ? 'border-blue-500 text-white' : 'border-blue-600 text-slate-800'}`}
                    />
                  </div>
                ) : (
                  <h2 className={`text-lg sm:text-xl font-black uppercase tracking-tight ${theme === 'dark' ? 'text-white' : 'text-slate-800'}`}>{profile.name}</h2>
                )}
                <p className="text-blue-500 font-black text-[8px] sm:text-[10px] uppercase tracking-widest mt-2">{user?.patientId || user?.userId}</p>
                <div className="flex justify-center flex-wrap gap-2 sm:gap-3 mt-6">
                  {isEditing ? (
                    <div className="flex flex-col sm:flex-row gap-2 w-full">
                      <input
                        type="number"
                        value={profile.age}
                        readOnly={Boolean(profile.dob)}
                        onChange={(e) => setProfile({ ...profile, age: e.target.value })}
                        className={`w-full sm:w-20 p-3 border rounded-xl text-[10px] font-black outline-none text-center ${theme === 'dark' ? 'bg-zinc-900 border-white/10 text-white' : 'bg-slate-50'}`}
                        placeholder="Age"
                        title={profile.dob ? "Auto-calculated from Date of Birth" : "Age"}
                      />
                      <select
                        value={profile.gender}
                        onChange={(e) => setProfile({ ...profile, gender: e.target.value })}
                        className={`flex-1 p-3 border rounded-xl text-[10px] font-black outline-none ${theme === 'dark' ? 'bg-zinc-900 border-white/10 text-white' : 'bg-slate-50'}`}
                      >
                        <option value="">Select Gender</option>
                        <option value="Male">Male</option>
                        <option value="Female">Female</option>
                        <option value="Other">Other</option>
                      </select>
                    </div>
                  ) : (
                    <>
                      <span className={`px-3 py-1 sm:px-4 sm:py-1.5 rounded-full text-[8px] sm:text-[10px] font-black uppercase tracking-widest ${theme === 'dark' ? 'bg-white/5 text-zinc-400' : 'bg-slate-100 text-slate-500'}`}>
                        {profile.age ? `${profile.age} Years` : 'Age N/A'}
                      </span>
                      <span className={`px-3 py-1 sm:px-4 sm:py-1.5 rounded-full text-[8px] sm:text-[10px] font-black uppercase tracking-widest ${theme === 'dark' ? 'bg-white/5 text-zinc-400' : 'bg-slate-100 text-slate-500'}`}>
                        {profile.gender || 'Gender N/A'}
                      </span>
                    </>
                  )}
                </div>
              </div>

              {/* Contact Hub */}
              <div className={`p-6 sm:p-8 rounded-[32px] sm:rounded-[48px] border shadow-xl transition-all duration-500 ${theme === 'dark' ? 'bg-[#0A0A0A] border-white/5 shadow-black/60' : 'bg-white border-slate-100'}`}>
                <h3 className="font-black uppercase tracking-[0.2em] text-[8px] sm:text-[10px] mb-6 sm:mb-8 flex items-center gap-3 text-blue-500 leading-none"><PhoneIcon size={14} className="sm:w-4 sm:h-4" /> Contact Hub</h3>
                <div className="space-y-6 sm:space-y-7 text-left">
                  <div className="flex items-center gap-4 sm:gap-5 group">
                    <div className={`w-9 h-9 sm:w-10 sm:h-10 rounded-xl sm:rounded-2xl flex items-center justify-center transition-all shrink-0 ${theme === 'dark' ? 'bg-white/5 text-zinc-500 group-hover:text-blue-400' : 'bg-slate-50 text-slate-400 group-hover:text-blue-600'}`}>
                      <Mail size={16} className="sm:w-4.5 sm:h-4.5" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-[7px] sm:text-[8px] font-black text-slate-500 uppercase tracking-widest mb-1">Email Address</p>
                      <p className="text-[10px] sm:text-xs font-bold truncate">{profile.email || 'Not provided'}</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-4 sm:gap-5 group">
                    <div className={`w-9 h-9 sm:w-10 sm:h-10 rounded-xl sm:rounded-2xl flex items-center justify-center transition-all shrink-0 ${theme === 'dark' ? 'bg-white/5 text-zinc-500 group-hover:text-blue-400' : 'bg-slate-50 text-slate-400 group-hover:text-blue-600'}`}>
                      <PhoneIcon size={16} className="sm:w-4.5 sm:h-4.5" />
                    </div>
                    <div className="flex-1 min-w-0 text-left">
                      <p className="text-[7px] sm:text-[8px] font-black text-slate-500 uppercase tracking-widest mb-1">Mobile Number (10 Digits)</p>
                      {isEditing ? (
                        <input
                          type="text"
                          maxLength={10}
                          placeholder="10-digit mobile number"
                          value={profile.phone}
                          onChange={(e) => setProfile({ ...profile, phone: e.target.value.replace(/\D/g, '').slice(0, 10) })}
                          className={`w-full text-[10px] sm:text-xs font-bold border-b outline-none bg-transparent py-1 ${theme === 'dark' ? 'border-white/10 text-white' : 'border-slate-200'}`}
                        />
                      ) : (
                        <p className={`text-[10px] sm:text-xs font-bold truncate ${profile.phone ? '' : 'text-zinc-500 italic'}`}>
                          {profile.phone || 'Not provided'}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-start gap-4 sm:gap-5 group text-left">
                    <div className={`w-9 h-9 sm:w-10 sm:h-10 rounded-xl sm:rounded-2xl flex items-center justify-center transition-all shrink-0 mt-1 ${theme === 'dark' ? 'bg-white/5 text-zinc-500 group-hover:text-blue-400' : 'bg-slate-50 text-slate-400 group-hover:text-blue-600'}`}>
                      <MapPin size={16} className="sm:w-4.5 sm:h-4.5" />
                    </div>
                    <div className="flex-1 min-w-0 text-left">
                      <p className="text-[7px] sm:text-[8px] font-black text-slate-500 uppercase tracking-widest mb-1">Residential Address</p>
                      {isEditing ? (
                        <textarea
                          rows={2}
                          placeholder="Enter residential address..."
                          value={profile.address}
                          onChange={(e) => setProfile({ ...profile, address: e.target.value })}
                          className={`w-full text-[10px] sm:text-xs font-bold border rounded-xl p-3 outline-none bg-transparent ${theme === 'dark' ? 'border-white/10 text-white' : 'border-slate-200'}`}
                        />
                      ) : (
                        <p className={`text-[10px] sm:text-xs font-bold leading-relaxed ${profile.address ? '' : 'text-zinc-500 italic'}`}>
                          {profile.address || 'Not provided'}
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* RIGHT COLUMN: Personal & Demographic Registry, Biometric Data, Guardian & Security */}
            <div className="lg:col-span-2 space-y-6 sm:space-y-8 text-left">

              {/* Personal & Identity Details Card (Registration Fields) */}
              <div className={`p-6 sm:p-10 rounded-[40px] sm:rounded-[56px] border shadow-xl transition-all duration-500 ${theme === 'dark' ? 'bg-[#0A0A0F] border-white/5 shadow-black/60' : 'bg-white border-slate-100'}`}>
                <h3 className="font-black uppercase tracking-[0.2em] text-[8px] sm:text-[10px] mb-8 flex items-center gap-3 text-blue-500 leading-none">
                  <User size={18} className="sm:w-5 sm:h-5" /> Personal & Identity Details
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                  {/* Date of Birth */}
                  <div className={`p-4 rounded-2xl border ${theme === 'dark' ? 'bg-white/[0.03] border-white/5' : 'bg-slate-50 border-slate-100'}`}>
                    <p className="text-[8px] font-black text-slate-500 uppercase tracking-widest flex items-center gap-1.5 mb-2">
                      <Calendar size={12} className="text-blue-400" /> Date of Birth
                    </p>
                    {isEditing ? (
                      <ClinicalDatePicker
                        value={toDateInputValue(profile.dob)}
                        max={new Date().toISOString().split('T')[0]}
                        onChange={(val) => handleDobChange(val)}
                      />
                    ) : (
                      <p className={`text-sm font-black ${profile.dob ? (theme === 'dark' ? 'text-white' : 'text-slate-800') : 'text-zinc-500 italic'}`}>
                        {formatDobDisplay(profile.dob)}
                      </p>
                    )}
                  </div>

                  {/* Age (Auto) */}
                  <div className={`p-4 rounded-2xl border ${theme === 'dark' ? 'bg-white/[0.03] border-white/5' : 'bg-slate-50 border-slate-100'}`}>
                    <p className="text-[8px] font-black text-slate-500 uppercase tracking-widest flex items-center gap-1.5 mb-2">
                      Age (Auto)
                    </p>
                    <p className={`text-sm font-black ${profile.age ? (theme === 'dark' ? 'text-white' : 'text-slate-800') : 'text-zinc-500 italic'}`}>
                      {profile.age ? `${profile.age} Years` : 'Not provided'}
                    </p>
                  </div>

                  {/* Profession / Occupation */}
                  <div className={`p-4 rounded-2xl border ${theme === 'dark' ? 'bg-white/[0.03] border-white/5' : 'bg-slate-50 border-slate-100'}`}>
                    <p className="text-[8px] font-black text-slate-500 uppercase tracking-widest flex items-center gap-1.5 mb-2">
                      <Briefcase size={12} className="text-purple-400" /> Profession / Occupation
                    </p>
                    {isEditing ? (
                      <input
                        type="text"
                        placeholder="e.g. Software Engineer, Student"
                        value={profile.profession}
                        onChange={(e) => setProfile({ ...profile, profession: e.target.value.replace(/[^a-zA-Z\s\-]/g, '') })}
                        className={`w-full p-2.5 rounded-xl border text-xs font-bold outline-none ${theme === 'dark' ? 'bg-zinc-900 border-white/10 text-white' : 'bg-white border-slate-200 text-slate-800'}`}
                      />
                    ) : (
                      <p className={`text-sm font-black ${profile.profession ? (theme === 'dark' ? 'text-white' : 'text-slate-800') : 'text-zinc-500 italic'}`}>
                        {profile.profession || 'Not provided'}
                      </p>
                    )}
                  </div>

                  {/* Aadhaar Card Number */}
                  <div className={`p-4 rounded-2xl border ${theme === 'dark' ? 'bg-white/[0.03] border-white/5' : 'bg-slate-50 border-slate-100'}`}>
                    <p className="text-[8px] font-black text-slate-500 uppercase tracking-widest flex items-center gap-1.5 mb-2">
                      <CreditCard size={12} className="text-emerald-400" /> Aadhaar Card Number (12 Digits)
                    </p>
                    {isEditing ? (
                      <input
                        type="text"
                        maxLength={12}
                        placeholder="12-digit Aadhaar number"
                        value={profile.aadhaarNumber}
                        onChange={(e) => setProfile({ ...profile, aadhaarNumber: e.target.value.replace(/\D/g, '').slice(0, 12) })}
                        className={`w-full p-2.5 rounded-xl border text-xs font-mono font-bold outline-none ${theme === 'dark' ? 'bg-zinc-900 border-white/10 text-white' : 'bg-white border-slate-200 text-slate-800'}`}
                      />
                    ) : (
                      <p className={`text-sm font-mono font-black ${profile.aadhaarNumber ? (theme === 'dark' ? 'text-white' : 'text-slate-800') : 'text-zinc-500 italic font-sans'}`}>
                        {formatAadhaar(profile.aadhaarNumber)}
                      </p>
                    )}
                  </div>
                </div>
              </div>

              {/* Biometric Data Card */}
              <div className={`p-6 sm:p-10 rounded-[40px] sm:rounded-[56px] border shadow-xl transition-all duration-500 ${theme === 'dark' ? 'bg-[#0A0A0F] border-white/5 shadow-black/60' : 'bg-white border-slate-100'}`}>
                <h3 className="font-black uppercase tracking-[0.2em] text-[8px] sm:text-[10px] mb-8 sm:mb-10 flex items-center gap-3 text-red-500 leading-none"><Droplet size={18} className="sm:w-5 sm:h-5" /> Biometric Data</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-8 sm:gap-12">
                  <div className="text-left">
                    <p className="text-[8px] sm:text-[10px] font-black mb-4 text-slate-500 uppercase tracking-widest">Blood Group</p>
                    {isEditing ? (
                      <select
                        value={profile.bloodGroup}
                        onChange={(e) => setProfile({ ...profile, bloodGroup: e.target.value })}
                        className={`px-4 h-12 sm:h-14 rounded-xl sm:rounded-2xl font-black text-xs sm:text-sm outline-none border transition-all ${theme === 'dark' ? 'bg-zinc-900 border-white/10 text-red-500' : 'bg-red-50 text-red-600 border-red-100'}`}
                      >
                        <option value="">Select Blood Group</option>
                        {['A+', 'A-', 'B+', 'B-', 'O+', 'O-', 'AB+', 'AB-'].map(bg => <option key={bg} value={bg}>{bg}</option>)}
                      </select>
                    ) : (
                      <div className={`inline-flex items-center justify-center w-12 h-12 sm:w-14 sm:h-14 rounded-xl sm:rounded-2xl font-black text-base sm:text-lg border transition-all ${theme === 'dark' ? 'bg-white/5 border-white/5 text-red-500' : 'bg-red-50 text-red-600 border-red-100 shadow-inner'}`}>
                        {profile.bloodGroup || '?'}
                      </div>
                    )}
                  </div>
                  <div className="text-left">
                    <p className="text-[8px] sm:text-[10px] font-black mb-4 text-slate-500 uppercase tracking-widest">Immune Reactions</p>
                    <div className="flex flex-wrap gap-2">
                      {profile.allergies.length === 0 && !isEditing && (
                        <span className="text-xs text-zinc-500 italic">No recorded allergies</span>
                      )}
                      {profile.allergies.map((a, i) => (
                        <span key={i} className={`px-3 py-1.5 sm:px-4 sm:py-2 rounded-lg sm:rounded-xl text-[8px] sm:text-[10px] font-black uppercase tracking-widest border flex items-center gap-2 transition-all ${theme === 'dark' ? 'bg-amber-500/10 text-amber-500 border-amber-500/20' : 'bg-amber-50 text-amber-600 border-amber-100'}`}>
                          <AlertCircle size={10} className="sm:w-3 sm:h-3" /> {a}
                          {isEditing && (
                            <button onClick={() => setProfile({ ...profile, allergies: profile.allergies.filter((_, idx) => idx !== i) })}>
                              <X size={10} strokeWidth={4} />
                            </button>
                          )}
                        </span>
                      ))}
                      {isEditing && (
                        <button
                          onClick={() => { const val = prompt("Enter allergy:"); if (val) setProfile({ ...profile, allergies: [...profile.allergies, val] }); }}
                          className={`px-3 py-1.5 sm:px-4 sm:py-2 border-2 border-dashed rounded-lg sm:rounded-xl text-[8px] sm:text-[10px] font-black uppercase tracking-widest transition-all ${theme === 'dark' ? 'border-white/10 text-zinc-600 hover:text-white' : 'border-slate-200 text-slate-400'}`}
                        >+ Sync</button>
                      )}
                    </div>
                  </div>
                  <div className="md:col-span-2 text-left">
                    <p className="text-[8px] sm:text-[10px] font-black mb-4 text-slate-500 uppercase tracking-widest">Clinical History Timeline</p>
                    <div className="space-y-2 sm:space-y-3">
                      {profile.medicalHistory.length === 0 && !isEditing && (
                        <span className="text-xs text-zinc-500 italic">No recorded chronic conditions</span>
                      )}
                      {profile.medicalHistory.map((h, i) => (
                        <div key={i} className={`p-4 sm:p-5 rounded-2xl sm:rounded-[24px] border flex items-center justify-between transition-all ${theme === 'dark' ? 'bg-white/5 border-white/5' : 'bg-slate-50 border-slate-100 shadow-inner'}`}>
                          <span className="text-[10px] sm:text-xs font-black uppercase tracking-tight text-blue-500 truncate mr-4">{h}</span>
                          {isEditing ? (
                            <button onClick={() => setProfile({ ...profile, medicalHistory: profile.medicalHistory.filter((_, idx) => idx !== i) })} className="text-red-500 shrink-0"><X size={14} strokeWidth={3} /></button>
                          ) : (
                            <Shield size={14} className="text-emerald-500 shrink-0" />
                          )}
                        </div>
                      ))}
                      {isEditing && (
                        <button
                          onClick={() => { const val = prompt("Enter condition:"); if (val) setProfile({ ...profile, medicalHistory: [...profile.medicalHistory, val] }); }}
                          className={`w-full p-4 border-2 border-dashed rounded-2xl sm:rounded-[24px] text-[8px] sm:text-[10px] font-black uppercase tracking-[0.2em] transition-all ${theme === 'dark' ? 'border-white/10 text-zinc-600 hover:text-white' : 'border-slate-200 text-slate-400'}`}
                        >+ Initialize Registry Segment</button>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* Guardian / Emergency Contact Card */}
              <div className="p-6 sm:p-8 rounded-[32px] sm:rounded-[48px] bg-blue-600 text-white shadow-2xl relative overflow-hidden group">
                <div className="absolute top-0 right-0 w-32 h-32 bg-white/10 rounded-full -mr-16 -mt-16 blur-2xl group-hover:bg-white/20 transition-all duration-1000"></div>
                <h3 className="font-black uppercase tracking-[0.2em] text-[8px] sm:text-[10px] mb-4 relative z-10 opacity-80 leading-none flex items-center gap-2">
                  <Users size={14} /> Guardian / Emergency Contact
                </h3>
                {isEditing ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 relative z-10">
                    <div>
                      <label className="text-[8px] font-black uppercase tracking-widest text-blue-100 block mb-1">Guardian Name</label>
                      <input
                        type="text"
                        placeholder="Guardian full name"
                        value={profile.guardianName}
                        onChange={(e) => setProfile({ ...profile, guardianName: e.target.value.replace(/[^a-zA-Z\s]/g, '') })}
                        className="w-full p-3 rounded-xl bg-white/15 border border-white/20 text-white placeholder:text-blue-200 text-xs font-bold outline-none"
                      />
                    </div>
                    <div>
                      <label className="text-[8px] font-black uppercase tracking-widest text-blue-100 block mb-1">Guardian Phone (10 Digits)</label>
                      <input
                        type="text"
                        maxLength={10}
                        placeholder="10-digit guardian phone"
                        value={profile.guardianPhone}
                        onChange={(e) => setProfile({ ...profile, guardianPhone: e.target.value.replace(/\D/g, '').slice(0, 10) })}
                        className="w-full p-3 rounded-xl bg-white/15 border border-white/20 text-white placeholder:text-blue-200 text-xs font-bold outline-none"
                      />
                    </div>
                  </div>
                ) : (
                  <div className="relative z-10 text-left">
                    <p className="text-lg sm:text-xl font-black uppercase tracking-tight truncate">
                      {profile.guardianName || 'Guardian Not Provided'}
                    </p>
                    <p className="text-xs sm:text-sm font-black text-blue-100 mt-1">
                      {profile.guardianPhone ? `+91 ${profile.guardianPhone}` : 'Guardian phone pending'}
                    </p>
                  </div>
                )}
              </div>

              {/* ACCESS SECURITY & CHANGE PASSWORD */}
              <div className={`p-6 sm:p-10 rounded-[32px] sm:rounded-[48px] border shadow-xl transition-all duration-500 text-left ${theme === 'dark' ? 'bg-[#0A0A0F] border-white/5 shadow-black/60' : 'bg-white border-slate-100'}`}>
                <h3 className="font-black uppercase tracking-[0.2em] text-[8px] sm:text-[10px] mb-8 sm:mb-10 flex items-center gap-3 text-blue-500 leading-none"><Lock size={18} className="sm:w-5 sm:h-5" /> Access Security & Password</h3>
                <div className="space-y-4">
                  <p className="text-[10px] font-black text-zinc-400 uppercase tracking-widest">Change Password</p>
                  <div className="relative">
                    <input
                      type={showOldPw ? 'text' : 'password'}
                      placeholder="Current Password"
                      value={oldPassword}
                      onChange={(e) => setOldPassword(e.target.value)}
                      className={`w-full pl-5 pr-12 py-4 border rounded-2xl outline-none font-semibold text-sm transition-all ${theme === 'dark' ? 'bg-white/5 border-white/10 text-zinc-200 placeholder:text-zinc-600 focus:border-blue-500' : 'bg-slate-50 border-slate-200 text-slate-800'}`}
                    />
                    <button type="button" className="absolute right-4 top-4 text-zinc-500 hover:text-zinc-300 transition-all" onClick={() => setShowOldPw(!showOldPw)}>
                      {showOldPw ? <EyeOff size={18} /> : <Eye size={18} />}
                    </button>
                  </div>
                  <div className="relative">
                    <input
                      type={showNewPw ? 'text' : 'password'}
                      placeholder="New Password"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      className={`w-full pl-5 pr-12 py-4 border rounded-2xl outline-none font-semibold text-sm transition-all ${theme === 'dark' ? 'bg-white/5 border-white/10 text-zinc-200 placeholder:text-zinc-600 focus:border-blue-500' : 'bg-slate-50 border-slate-200 text-slate-800'}`}
                    />
                    <button type="button" className="absolute right-4 top-4 text-zinc-500 hover:text-zinc-300 transition-all" onClick={() => setShowNewPw(!showNewPw)}>
                      {showNewPw ? <EyeOff size={18} /> : <Eye size={18} />}
                    </button>
                  </div>
                  <button
                    onClick={handleUpdatePassword}
                    disabled={updatingPw}
                    className="w-full py-4 bg-blue-600 hover:bg-blue-500 text-white rounded-2xl font-black text-xs uppercase tracking-widest shadow-xl shadow-blue-500/20 flex items-center justify-center gap-2 hover:scale-[1.01] transition-all disabled:opacity-50"
                  >
                    <Key size={16} /> {updatingPw ? 'Updating...' : 'Update Password'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
};

export default PatientProfile;
