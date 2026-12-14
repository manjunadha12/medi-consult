import React from 'react';
import { FileText } from 'lucide-react';
import { isMobileApp, openDocumentUrl, resolveAssetUrl } from '../../utils/mobileActions';

/**
 * Clean Document & Radiograph Viewer
 * Displays only the uploaded image or PDF without synthetic target circles, axes, or image filters.
 */
const RadiographViewer = ({ imageSrc }) => {
  if (!imageSrc) return null;

  const isPdf = typeof imageSrc === 'string' && imageSrc.toLowerCase().includes('.pdf');
  const resolvedSrc = resolveAssetUrl(imageSrc);
  const mobileViewer = isMobileApp();

  return (
    <div className="rounded-3xl border border-white/10 bg-[#0A0A0A] p-5 sm:p-6 text-left shadow-2xl space-y-4">
      <div className="flex items-center justify-between gap-3">
        <h4 className="text-xs font-black uppercase tracking-[0.2em] text-zinc-400 flex items-center gap-2">
          <FileText size={16} className="text-blue-500" />
          {isPdf ? 'Uploaded Medical Report (PDF)' : 'Uploaded Medical Image'}
        </h4>
        <button
          type="button"
          onClick={() => openDocumentUrl(resolvedSrc)}
          className="px-3.5 py-1.5 rounded-xl bg-blue-600/10 hover:bg-blue-600/20 border border-blue-500/25 text-blue-400 text-[10px] font-black uppercase tracking-wider transition-all"
        >
          {isPdf ? 'Open PDF' : 'Open Image'}
        </button>
      </div>

      {isPdf ? (
        mobileViewer ? (
          <div className="rounded-2xl border border-white/10 bg-zinc-950/90 p-6 flex flex-col items-center justify-center text-center gap-4">
            <FileText size={28} className="text-blue-400" />
            <p className="text-xs font-bold text-zinc-400">
              Tap below to open this PDF in your mobile viewer or browser.
            </p>
            <button
              type="button"
              onClick={() => openDocumentUrl(resolvedSrc)}
              className="px-6 py-3 rounded-2xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-black uppercase tracking-widest shadow-lg"
            >
              Open / View PDF
            </button>
          </div>
        ) : (
          <div className="rounded-2xl overflow-hidden border border-white/10 bg-zinc-950">
            <iframe
              src={resolvedSrc}
              title="Uploaded Medical Report PDF"
              className="w-full h-[540px] bg-white"
            />
          </div>
        )
      ) : (
        <div className="rounded-2xl overflow-hidden border border-white/10 bg-black/95 flex items-center justify-center p-3 sm:p-4">
          <img
            src={resolvedSrc}
            alt="Uploaded Medical Image"
            className="max-h-[560px] w-auto max-w-full object-contain rounded-xl"
          />
        </div>
      )}
    </div>
  );
};

export default RadiographViewer;
