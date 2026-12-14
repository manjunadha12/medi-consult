import React, { useState, useEffect } from 'react';
import {
  X, Pill, Info, AlertTriangle, Shield, ShieldCheck, FlaskConical,
  Layout, Zap, Thermometer, Database, Loader2, Sparkles, Clock
} from 'lucide-react';
import api from '../../utils/api';
import useStore from '../../store/useStore';
import { fullMedicinesDataset } from '../../utils/medicinesData';

const stripFormAndStrength = (rawName = '') => {
  return String(rawName)
    .replace(/^(tab\.?|tablet|cap\.?|capsule|syr\.?|syrup|inj\.?|injection|drops|cream|gel|oint\.?|ointment)\s+/i, '')
    .replace(/\b\d+(\.\d+)?\s*(mg|mcg|g|gm|ml|iu|%)\b/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
};

const findLocalMedicine = (prescribedMed) => {
  const rawName = typeof prescribedMed === 'string' ? prescribedMed : (prescribedMed?.name || '');
  const rawGeneric = typeof prescribedMed === 'object' ? (prescribedMed?.genericName || '') : '';

  const candidates = [
    rawName.trim(),
    stripFormAndStrength(rawName),
    rawGeneric.trim(),
    stripFormAndStrength(rawGeneric)
  ]
    .map(s => s.toLowerCase())
    .filter(s => s.length >= 2);

  const uniqueCandidates = [...new Set(candidates)];
  if (uniqueCandidates.length === 0) return null;

  for (const q of uniqueCandidates) {
    const exact =
      fullMedicinesDataset.find(m => m.name.toLowerCase() === q) ||
      fullMedicinesDataset.find(m => m.genericName?.toLowerCase() === q) ||
      fullMedicinesDataset.find(m => m.brandNames?.some(bn => bn.toLowerCase() === q));
    if (exact) return exact;
  }

  for (const q of uniqueCandidates) {
    const partial =
      fullMedicinesDataset.find(m => m.name.toLowerCase().includes(q) || q.includes(m.name.toLowerCase())) ||
      fullMedicinesDataset.find(m => m.genericName?.toLowerCase().includes(q)) ||
      fullMedicinesDataset.find(m => m.brandNames?.some(bn => bn.toLowerCase().includes(q) || q.includes(bn.toLowerCase())));
    if (partial) return partial;
  }

  // Word-token fallback (first significant word >= 4 chars)
  for (const q of uniqueCandidates) {
    const firstWord = q.split(/\s+/).find(w => w.length >= 4);
    if (firstWord) {
      const tokenMatch =
        fullMedicinesDataset.find(m => m.name.toLowerCase().includes(firstWord)) ||
        fullMedicinesDataset.find(m => m.genericName?.toLowerCase().includes(firstWord)) ||
        fullMedicinesDataset.find(m => m.brandNames?.some(bn => bn.toLowerCase().includes(firstWord)));
      if (tokenMatch) return tokenMatch;
    }
  }

  return null;
};

/**
 * Medicine Assistant Popup Modal
 * Opens directly inside Prescription Terminal (no page redirect) when a patient or doctor clicks on any prescribed tablet.
 */
const MedicineAssistantModal = ({ isOpen, onClose, prescribedMed }) => {
  const { theme } = useStore();
  const isDark = theme === 'dark';

  const [loading, setLoading] = useState(false);
  const [medicine, setMedicine] = useState(null);

  useEffect(() => {
    if (!isOpen || !prescribedMed) return;

    let cancelled = false;
    const medName = typeof prescribedMed === 'string' ? prescribedMed : prescribedMed.name;

    const resolveMedicineInfo = async () => {
      setLoading(true);
      setMedicine(null);

      // 1. Instant local registry match
      const localMatch = findLocalMedicine(prescribedMed);
      if (localMatch) {
        if (!cancelled) {
          setMedicine({
            ...localMatch,
            aiExplanation: `Institutional Registry Match: Clinical pharmacology profile loaded for ${localMatch.name}.`,
            isRegistryMatch: true,
            sideEffects: Array.isArray(localMatch.sideEffects) ? localMatch.sideEffects : [],
            precautions: Array.isArray(localMatch.precautions) ? localMatch.precautions : []
          });
          setLoading(false);
        }
        return;
      }

      // 2. Fallback to backend Medicine Assistant synthesis
      try {
        const cleanQuery = stripFormAndStrength(medName) || medName;
        const { data } = await api.post('/ai/analyze-medicine', { medicineName: cleanQuery });
        let parsed = data;
        if (typeof data === 'string') parsed = JSON.parse(data);
        if (!cancelled && parsed && !parsed.error) {
          setMedicine({
            ...parsed,
            sideEffects: Array.isArray(parsed.sideEffects) ? parsed.sideEffects : [],
            precautions: Array.isArray(parsed.precautions) ? parsed.precautions : []
          });
          setLoading(false);
          return;
        }
      } catch (_) {}

      // 3. Offline structured clinical summary fallback
      if (!cancelled) {
        setMedicine({
          name: medName || 'Prescribed Medication',
          genericName: typeof prescribedMed === 'object' ? (prescribedMed.genericName || 'Prescribed Formulation') : 'Prescribed Formulation',
          category: typeof prescribedMed === 'object' ? (prescribedMed.dosageForm || 'Prescription Medication') : 'Medication',
          usedFor: 'Prescribed by your consulting physician as part of your active treatment plan.',
          howItWorks: 'Follow the exact prescribed dosage, frequency, and meal timing directives provided by your doctor.',
          dosage: typeof prescribedMed === 'object'
            ? `${prescribedMed.dosage || prescribedMed.strength || 'As directed'} • ${prescribedMed.frequency || ''} (${prescribedMed.foodInstruction || 'As advised'})`.trim()
            : 'Take strictly as prescribed',
          pregnancySafety: 'Consult your prescribing physician before use during pregnancy or lactation.',
          manufacturer: typeof prescribedMed === 'object' ? (prescribedMed.manufacturer || 'Licensed Pharmaceutical Registry') : 'Licensed Registry',
          storage: 'Store below 25°C in a cool, dry place away from children and direct sunlight.',
          sideEffects: ['Mild gastric discomfort (take as directed with/after food if advised)', 'Contact your doctor if rash or unusual symptoms appear'],
          precautions: ['Complete the full prescribed duration unless advised otherwise', 'Do not exceed the recommended daily dose'],
          aiExplanation: 'Showing prescribed clinical directions from your verified prescription alongside standard safety guidance.'
        });
        setLoading(false);
      }
    };

    resolveMedicineInfo();
    return () => { cancelled = true; };
  }, [isOpen, prescribedMed]);

  if (!isOpen || !prescribedMed) return null;

  const medObj = typeof prescribedMed === 'object' ? prescribedMed : { name: prescribedMed };

  const InfoTile = ({ label, value, icon: Icon, color }) => (
    <div className={`p-4 rounded-2xl border text-left ${isDark ? 'bg-white/[0.03] border-white/10' : 'bg-slate-50 border-slate-200'}`}>
      <div className="flex items-center gap-2 mb-1.5">
        <Icon size={14} className={color} />
        <span className="text-[9px] font-black uppercase tracking-widest text-zinc-500">{label}</span>
      </div>
      <p className={`text-xs font-bold leading-relaxed ${isDark ? 'text-zinc-200' : 'text-slate-700'}`}>
        {value || 'N/A'}
      </p>
    </div>
  );

  return (
    <div
      className="fixed inset-0 z-[3000] bg-black/80 backdrop-blur-md flex items-center justify-center p-4 sm:p-6 animate-in fade-in duration-200"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`max-w-3xl w-full rounded-[36px] border shadow-2xl overflow-hidden flex flex-col max-h-[90vh] text-left ${
          isDark ? 'bg-[#0A0C12] border-white/15 text-zinc-200' : 'bg-white border-slate-200 text-slate-700'
        }`}
      >
        {/* Modal Header */}
        <div className="p-6 sm:p-7 border-b border-white/10 flex items-start justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-blue-600/15 border border-blue-500/30 text-blue-400 flex items-center justify-center shrink-0">
              <Pill size={24} />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="px-2.5 py-0.5 rounded-full bg-blue-500/10 border border-blue-500/20 text-blue-400 text-[9px] font-black uppercase tracking-widest flex items-center gap-1">
                  <Sparkles size={10} /> Medicine Assistant
                </span>
                {medicine?.isRegistryMatch && (
                  <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-[9px] font-black uppercase tracking-widest flex items-center gap-1">
                    <ShieldCheck size={10} /> Verified Drug Profile
                  </span>
                )}
              </div>
              <h3 className={`text-xl sm:text-2xl font-black uppercase tracking-tight mt-1 ${isDark ? 'text-white' : 'text-slate-900'}`}>
                {medicine?.name || medObj.name}
              </h3>
              {(medicine?.genericName || medObj.genericName) && (
                <p className="text-[10px] font-bold uppercase tracking-widest text-zinc-500 mt-0.5">
                  Generic: {medicine?.genericName || medObj.genericName}
                  {medicine?.category ? ` • ${medicine.category}` : ''}
                </p>
              )}
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-2.5 rounded-xl bg-white/5 hover:bg-white/10 text-zinc-400 hover:text-white transition-all"
            title="Close Medicine Assistant"
          >
            <X size={20} />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto custom-scrollbar p-6 sm:p-7 space-y-6">
          {/* Active Prescription Context Strip */}
          {(medObj.dosage || medObj.frequency || medObj.foodInstruction || medObj.durationValue) && (
            <div className="p-4 rounded-2xl bg-blue-600/10 border border-blue-500/25 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-blue-400 text-[10px] font-black uppercase tracking-widest">
                <Clock size={14} /> Your Prescribed Regimen
              </div>
              <div className="flex flex-wrap gap-2 text-[10px] font-black uppercase">
                {medObj.dosage && <span className="px-2.5 py-1 rounded-lg bg-white/10 text-white">{medObj.dosage}</span>}
                {medObj.frequency && <span className="px-2.5 py-1 rounded-lg bg-white/10 text-white">{medObj.frequency}</span>}
                {medObj.foodInstruction && <span className="px-2.5 py-1 rounded-lg bg-emerald-500/20 text-emerald-300">{medObj.foodInstruction}</span>}
                {medObj.durationValue && <span className="px-2.5 py-1 rounded-lg bg-white/10 text-zinc-200">{medObj.durationValue} {medObj.durationUnit}</span>}
              </div>
            </div>
          )}

          {loading ? (
            <div className="py-16 flex flex-col items-center justify-center gap-4 text-center">
              <Loader2 size={36} className="animate-spin text-blue-500" />
              <p className="text-xs font-black uppercase tracking-[0.25em] text-blue-400">
                Loading Medicine Pharmacology Profile...
              </p>
            </div>
          ) : medicine && (
            <>
              {medicine.brandNames && medicine.brandNames.length > 0 && (
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[9px] font-black uppercase tracking-widest text-zinc-500 mr-1">Common Brands:</span>
                  {medicine.brandNames.map((bn, i) => (
                    <span key={i} className="px-2.5 py-1 rounded-lg bg-white/5 border border-white/10 text-[10px] font-bold text-zinc-300">
                      {bn}
                    </span>
                  ))}
                </div>
              )}

              <div className={`p-4 rounded-2xl border ${isDark ? 'bg-white/[0.02] border-white/5' : 'bg-blue-50/50 border-blue-100'}`}>
                <p className="text-[9px] font-black text-blue-400 uppercase tracking-widest mb-1 flex items-center gap-1.5">
                  <Info size={13} /> Clinical Overview
                </p>
                <p className={`text-xs font-medium leading-relaxed ${isDark ? 'text-zinc-300' : 'text-slate-700'}`}>
                  {medicine.aiExplanation}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <InfoTile label="Used For" value={medicine.usedFor} icon={Layout} color="text-blue-400" />
                <InfoTile label="How It Works" value={medicine.howItWorks} icon={Zap} color="text-purple-400" />
                <InfoTile label="Standard Dosage" value={medicine.dosage} icon={FlaskConical} color="text-emerald-400" />
                <InfoTile label="Pregnancy & Lactation" value={medicine.pregnancySafety} icon={Shield} color="text-rose-400" />
                <InfoTile label="Storage" value={medicine.storage} icon={Thermometer} color="text-cyan-400" />
                <InfoTile label="Manufacturers" value={medicine.manufacturer} icon={Database} color="text-amber-400" />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="p-4 rounded-2xl bg-rose-500/5 border border-rose-500/20 space-y-2.5">
                  <p className="text-[9px] font-black text-rose-400 uppercase tracking-widest flex items-center gap-1.5">
                    <AlertTriangle size={13} /> Possible Side Effects
                  </p>
                  <ul className="space-y-1.5">
                    {(medicine.sideEffects || []).map((se, i) => (
                      <li key={i} className="text-xs font-semibold text-rose-300/90 flex items-start gap-2">
                        <span className="text-rose-400">•</span>
                        <span>{se}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="p-4 rounded-2xl bg-amber-500/5 border border-amber-500/20 space-y-2.5">
                  <p className="text-[9px] font-black text-amber-400 uppercase tracking-widest flex items-center gap-1.5">
                    <Shield size={13} /> Safety Precautions
                  </p>
                  <ul className="space-y-1.5">
                    {(medicine.precautions || []).map((pr, i) => (
                      <li key={i} className="text-xs font-semibold text-amber-200/90 flex items-start gap-2">
                        <span className="text-amber-400">•</span>
                        <span>{pr}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="p-5 sm:p-6 border-t border-white/10 flex justify-end">
          <button
            onClick={onClose}
            className="px-7 py-3 bg-blue-600 hover:bg-blue-500 text-white rounded-2xl font-black text-[10px] uppercase tracking-widest transition-all active:scale-95"
          >
            Back to Prescription
          </button>
        </div>
      </div>
    </div>
  );
};

export default MedicineAssistantModal;
