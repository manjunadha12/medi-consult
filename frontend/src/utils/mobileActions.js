import { Capacitor } from '@capacitor/core';
import { Browser } from '@capacitor/browser';
import { toast } from 'react-hot-toast';
import { BACKEND_URL } from './api';

export const isMobileApp = () => {
  try {
    if (Capacitor?.isNativePlatform?.()) return true;
  } catch (_) {}
  if (typeof window === 'undefined') return false;
  return (
    window.location.origin.startsWith('capacitor:') ||
    (window.location.origin.includes('://localhost') && !window.location.port)
  );
};

export const resolveAssetUrl = (rawUrl) => {
  if (!rawUrl || typeof rawUrl !== 'string') return '';
  if (/^(https?:|data:|blob:|mailto:|tel:)/i.test(rawUrl)) {
    return rawUrl;
  }
  const normalizedPath = rawUrl.startsWith('/') ? rawUrl : `/${rawUrl}`;
  const base =
    BACKEND_URL && typeof window !== 'undefined' && BACKEND_URL !== window.location.origin
      ? BACKEND_URL
      : (typeof window !== 'undefined' ? window.location.origin : '');
  return `${base}${normalizedPath}`;
};

export const openDocumentUrl = async (rawUrl) => {
  const url = resolveAssetUrl(rawUrl);
  if (!url) {
    toast.error('Document URL not available');
    return;
  }

  if (isMobileApp()) {
    // 1. Try native Intent / viewer bridge first for PDFs & local downloads, then Capacitor Browser
    const isPdf = url.toLowerCase().includes('.pdf');
    if (isPdf && window?.MediConsultNative?.openExternalUrl) {
      try {
        window.MediConsultNative.openExternalUrl(url);
        return;
      } catch (e) {
        console.warn('[MOBILE_PDF_BRIDGE_WARN]', e);
      }
    }

    try {
      await Browser.open({ url, presentationStyle: 'fullscreen' });
      return;
    } catch (err) {
      console.warn('[CAPACITOR_BROWSER_WARN]', err);
      if (window?.MediConsultNative?.openExternalUrl) {
        window.MediConsultNative.openExternalUrl(url);
        return;
      }
    }
  }

  window.open(url, '_blank', 'noopener,noreferrer');
};

export const printDocument = ({ title = 'MediConsult_Document', htmlContent = null } = {}) => {
  if (isMobileApp() && window?.MediConsultNative) {
    try {
      if (htmlContent) {
        window.MediConsultNative.printHtml(htmlContent, title);
      } else {
        window.MediConsultNative.printCurrentPage(title);
      }
      return;
    } catch (err) {
      console.error('[MOBILE_PRINT_ERR]', err);
      toast.error('Unable to open Android print dialog');
      return;
    }
  }

  if (htmlContent) {
    const printWindow = window.open('', '_blank');
    if (!printWindow) {
      toast.error('Popup blocked. Please allow popups to print.');
      return;
    }
    printWindow.document.write(htmlContent);
    printWindow.document.close();
    return;
  }

  window.print();
};

let hooksInstalled = false;

export const installMobilePrintAndPdfHooks = () => {
  if (typeof window === 'undefined' || hooksInstalled) return;
  hooksInstalled = true;

  if (!isMobileApp()) return;

  // Polyfill window.print() globally so every React print button launches Android PrintManager
  const nativeBridgePrint = () => {
    if (window?.MediConsultNative?.printCurrentPage) {
      window.MediConsultNative.printCurrentPage(document.title || 'MediConsult_Report');
    } else {
      toast.error('Print service requires updated Android build.');
    }
  };

  try {
    window.print = nativeBridgePrint;
  } catch (_) {}

  // Intercept external / PDF / _blank links inside Capacitor WebView and open via native viewer/Browser
  document.addEventListener(
    'click',
    (e) => {
      const anchor = e.target?.closest?.('a[href]');
      if (!anchor) return;
      const href = anchor.getAttribute('href');
      if (!href || href.startsWith('#')) return;

      const isBlank = anchor.getAttribute('target') === '_blank';
      const isAssetOrPdf =
        href.toLowerCase().includes('.pdf') ||
        href.startsWith('/uploads/') ||
        href.startsWith('/books/') ||
        href.includes('/uploads/') ||
        href.includes('/books/');

      if (isBlank || isAssetOrPdf) {
        e.preventDefault();
        e.stopPropagation();
        openDocumentUrl(href);
      }
    },
    true
  );
};
