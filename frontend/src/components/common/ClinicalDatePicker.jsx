import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import {
  Calendar as CalendarIcon, ChevronLeft, ChevronRight, X, RotateCcw
} from 'lucide-react';
import useStore from '../../store/useStore';

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
];
const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

const pad = (n) => String(n).padStart(2, '0');

const parseYMD = (str) => {
  if (!str || typeof str !== 'string') return null;
  const m = str.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return null;
  const y = Number(m[1]);
  const mo = Number(m[2]) - 1;
  const d = Number(m[3]);
  const dt = new Date(y, mo, d);
  if (dt.getFullYear() !== y || dt.getMonth() !== mo || dt.getDate() !== d) return null;
  return dt;
};

const toYMD = (date) => {
  if (!date) return '';
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
};

const formatDisplay = (str) => {
  const dt = parseYMD(str);
  if (!dt) return '';
  return `${pad(dt.getDate())}-${pad(dt.getMonth() + 1)}-${dt.getFullYear()}`;
};

/**
 * Custom Clinical Date Picker with dark/light glassmorphic popover,
 * quick Month & Year grid selectors (ideal for DOB & scheduling), and viewport-aware portal positioning.
 */
const ClinicalDatePicker = ({
  value = '',
  onChange,
  min,
  max,
  placeholder = 'dd-mm-yyyy',
  required = false,
  disabled = false,
  className = '',
  compact = false,
  themeOverride = null,
  align = 'left'
}) => {
  const storeTheme = useStore((s) => s.theme);
  const theme = themeOverride || storeTheme || 'dark';
  const isDark = theme === 'dark';

  const triggerRef = useRef(null);
  const popoverRef = useRef(null);

  const [open, setOpen] = useState(false);
  const [viewMode, setViewMode] = useState('days'); // 'days' | 'months' | 'years'
  const [coords, setCoords] = useState({ top: 0, left: 0 });

  const selectedDate = parseYMD(value);
  const minDate = parseYMD(min);
  const maxDate = parseYMD(max);
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const initialFocus = selectedDate || (maxDate && maxDate < today ? maxDate : (minDate && minDate > today ? minDate : today));
  const [viewYear, setViewYear] = useState(initialFocus.getFullYear());
  const [viewMonth, setViewMonth] = useState(initialFocus.getMonth());
  const [yearBlockStart, setYearBlockStart] = useState(Math.floor(initialFocus.getFullYear() / 12) * 12);

  useEffect(() => {
    if (selectedDate) {
      setViewYear(selectedDate.getFullYear());
      setViewMonth(selectedDate.getMonth());
      setYearBlockStart(Math.floor(selectedDate.getFullYear() / 12) * 12);
    }
  }, [value]);

  const updatePosition = () => {
    if (!triggerRef.current) return;
    const rect = triggerRef.current.getBoundingClientRect();
    const popWidth = 310;
    const popHeight = 360;

    let left = align === 'right' ? rect.right - popWidth : rect.left;
    if (left + popWidth > window.innerWidth - 12) {
      left = window.innerWidth - popWidth - 12;
    }
    if (left < 12) left = 12;

    let top = rect.bottom + 8;
    if (top + popHeight > window.innerHeight - 12 && rect.top > popHeight + 12) {
      top = rect.top - popHeight - 8;
    }

    setCoords({ top, left });
  };

  useEffect(() => {
    if (!open) return;
    updatePosition();
    setViewMode('days');

    const handleOutside = (e) => {
      if (
        triggerRef.current && !triggerRef.current.contains(e.target) &&
        popoverRef.current && !popoverRef.current.contains(e.target)
      ) {
        setOpen(false);
      }
    };
    const handleScrollOrResize = () => updatePosition();

    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('resize', handleScrollOrResize);
    window.addEventListener('scroll', handleScrollOrResize, true);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('resize', handleScrollOrResize);
      window.removeEventListener('scroll', handleScrollOrResize, true);
    };
  }, [open]);

  const isDateDisabled = (dt) => {
    if (!dt) return false;
    const d = new Date(dt.getFullYear(), dt.getMonth(), dt.getDate());
    if (minDate && d < new Date(minDate.getFullYear(), minDate.getMonth(), minDate.getDate())) return true;
    if (maxDate && d > new Date(maxDate.getFullYear(), maxDate.getMonth(), maxDate.getDate())) return true;
    return false;
  };

  const emitChange = (nextVal) => {
    if (onChange) onChange(nextVal);
  };

  const handleSelectDate = (dt) => {
    if (isDateDisabled(dt)) return;
    emitChange(toYMD(dt));
    setOpen(false);
  };

  const handlePrevMonth = () => {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  // Build 42-cell 6x7 calendar grid
  const firstDayOfMonth = new Date(viewYear, viewMonth, 1).getDay();
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
  const daysInPrevMonth = new Date(viewYear, viewMonth, 0).getDate();

  const calendarCells = [];
  for (let i = firstDayOfMonth - 1; i >= 0; i--) {
    calendarCells.push({
      date: new Date(viewYear, viewMonth - 1, daysInPrevMonth - i),
      isCurrentMonth: false
    });
  }
  for (let d = 1; d <= daysInMonth; d++) {
    calendarCells.push({
      date: new Date(viewYear, viewMonth, d),
      isCurrentMonth: true
    });
  }
  const remaining = 42 - calendarCells.length;
  for (let d = 1; d <= remaining; d++) {
    calendarCells.push({
      date: new Date(viewYear, viewMonth + 1, d),
      isCurrentMonth: false
    });
  }

  const todayDisabled = isDateDisabled(today);

  const popoverContent = open ? (
    <div
      ref={popoverRef}
      style={{ top: `${coords.top}px`, left: `${coords.left}px`, width: '310px' }}
      className={`fixed z-[1000000] rounded-3xl border p-4 shadow-2xl backdrop-blur-2xl select-none animate-in fade-in zoom-in-95 duration-150 ${
        isDark
          ? 'bg-[#0C0E14]/98 border-white/15 text-zinc-200 shadow-black/90'
          : 'bg-white border-slate-200 text-slate-700 shadow-slate-300/60'
      }`}
    >
      {/* Top Header Navigation */}
      <div className="flex items-center justify-between gap-2 pb-3 mb-3 border-b border-white/10">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setViewMode(viewMode === 'months' ? 'days' : 'months')}
            className={`px-2.5 py-1.5 rounded-xl text-xs font-black uppercase tracking-wider transition-all ${
              viewMode === 'months'
                ? 'bg-blue-600 text-white'
                : isDark ? 'hover:bg-white/10 text-white' : 'hover:bg-slate-100 text-slate-800'
            }`}
          >
            {MONTHS[viewMonth]}
          </button>
          <button
            type="button"
            onClick={() => {
              setYearBlockStart(Math.floor(viewYear / 12) * 12);
              setViewMode(viewMode === 'years' ? 'days' : 'years');
            }}
            className={`px-2.5 py-1.5 rounded-xl text-xs font-black tracking-wider transition-all ${
              viewMode === 'years'
                ? 'bg-blue-600 text-white'
                : isDark ? 'bg-white/5 hover:bg-white/10 text-blue-400' : 'bg-slate-100 hover:bg-slate-200 text-blue-600'
            }`}
          >
            {viewYear}
          </button>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => {
              if (viewMode === 'years') setYearBlockStart((y) => y - 12);
              else if (viewMode === 'months') setViewYear((y) => y - 1);
              else handlePrevMonth();
            }}
            className={`p-1.5 rounded-xl transition-all ${isDark ? 'hover:bg-white/10 text-zinc-400 hover:text-white' : 'hover:bg-slate-100 text-slate-500 hover:text-slate-800'}`}
            title="Previous"
          >
            <ChevronLeft size={16} />
          </button>
          <button
            type="button"
            onClick={() => {
              if (viewMode === 'years') setYearBlockStart((y) => y + 12);
              else if (viewMode === 'months') setViewYear((y) => y + 1);
              else handleNextMonth();
            }}
            className={`p-1.5 rounded-xl transition-all ${isDark ? 'hover:bg-white/10 text-zinc-400 hover:text-white' : 'hover:bg-slate-100 text-slate-500 hover:text-slate-800'}`}
            title="Next"
          >
            <ChevronRight size={16} />
          </button>
        </div>
      </div>

      {/* VIEW 1: DAYS GRID */}
      {viewMode === 'days' && (
        <>
          <div className="grid grid-cols-7 gap-1 mb-1.5">
            {DAYS.map((day) => (
              <div key={day} className="text-center text-[10px] font-black uppercase tracking-wider text-zinc-500 py-1">
                {day}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1">
            {calendarCells.map(({ date, isCurrentMonth }, idx) => {
              const ymd = toYMD(date);
              const isSelected = value === ymd;
              const isToday = toYMD(today) === ymd;
              const cellDisabled = isDateDisabled(date);

              return (
                <button
                  key={idx}
                  type="button"
                  disabled={cellDisabled}
                  onClick={() => handleSelectDate(date)}
                  className={`h-9 rounded-xl text-xs font-bold transition-all flex items-center justify-center relative ${
                    cellDisabled
                      ? 'opacity-20 cursor-not-allowed'
                      : isSelected
                      ? 'bg-blue-600 text-white font-black shadow-lg shadow-blue-600/40 scale-105'
                      : isToday
                      ? isDark
                        ? 'bg-blue-500/15 text-blue-400 border border-blue-500/40 font-black'
                        : 'bg-blue-50 text-blue-600 border border-blue-300 font-black'
                      : isCurrentMonth
                      ? isDark
                        ? 'text-zinc-200 hover:bg-white/10 hover:text-white'
                        : 'text-slate-700 hover:bg-slate-100'
                      : isDark
                      ? 'text-zinc-600 hover:bg-white/5'
                      : 'text-slate-400 hover:bg-slate-50'
                  }`}
                >
                  {date.getDate()}
                </button>
              );
            })}
          </div>
        </>
      )}

      {/* VIEW 2: MONTHS GRID */}
      {viewMode === 'months' && (
        <div className="grid grid-cols-3 gap-2 py-2">
          {MONTHS_SHORT.map((mName, idx) => {
            const isActive = idx === viewMonth;
            return (
              <button
                key={mName}
                type="button"
                onClick={() => {
                  setViewMonth(idx);
                  setViewMode('days');
                }}
                className={`py-3 rounded-2xl text-xs font-black uppercase tracking-wider transition-all ${
                  isActive
                    ? 'bg-blue-600 text-white shadow-lg shadow-blue-600/30'
                    : isDark
                    ? 'bg-white/5 text-zinc-300 hover:bg-white/10 hover:text-white'
                    : 'bg-slate-50 text-slate-700 hover:bg-slate-100'
                }`}
              >
                {mName}
              </button>
            );
          })}
        </div>
      )}

      {/* VIEW 3: YEARS GRID (Fast DOB & Year Selection) */}
      {viewMode === 'years' && (
        <div className="grid grid-cols-3 gap-2 py-2">
          {Array.from({ length: 12 }, (_, i) => yearBlockStart + i).map((yr) => {
            const isActive = yr === viewYear;
            const outOfBounds =
              (minDate && yr < minDate.getFullYear()) ||
              (maxDate && yr > maxDate.getFullYear());
            return (
              <button
                key={yr}
                type="button"
                disabled={outOfBounds}
                onClick={() => {
                  setViewYear(yr);
                  setViewMode('months');
                }}
                className={`py-3 rounded-2xl text-xs font-black transition-all ${
                  outOfBounds
                    ? 'opacity-20 cursor-not-allowed'
                    : isActive
                    ? 'bg-blue-600 text-white shadow-lg shadow-blue-600/30'
                    : isDark
                    ? 'bg-white/5 text-zinc-300 hover:bg-white/10 hover:text-white'
                    : 'bg-slate-50 text-slate-700 hover:bg-slate-100'
                }`}
              >
                {yr}
              </button>
            );
          })}
        </div>
      )}

      {/* Footer Quick Actions */}
      <div className="flex items-center justify-between pt-3 mt-3 border-t border-white/10">
        <button
          type="button"
          onClick={() => {
            emitChange('');
            setOpen(false);
          }}
          className="px-3 py-1.5 rounded-xl text-[10px] font-black uppercase tracking-wider text-zinc-400 hover:text-rose-400 hover:bg-rose-500/10 transition-all flex items-center gap-1"
        >
          <RotateCcw size={11} /> Clear
        </button>

        <button
          type="button"
          disabled={todayDisabled}
          onClick={() => handleSelectDate(today)}
          className={`px-3 py-1.5 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all ${
            todayDisabled
              ? 'opacity-30 cursor-not-allowed text-zinc-500'
              : 'bg-blue-600/15 text-blue-400 hover:bg-blue-600 hover:text-white border border-blue-500/25'
          }`}
        >
          Today
        </button>
      </div>
    </div>
  ) : null;

  return (
    <div ref={triggerRef} className={`relative ${compact ? 'inline-flex' : 'w-full'}`}>
      {/* Hidden input to preserve native HTML required form validation if used inside <form> */}
      {required && (
        <input
          tabIndex={-1}
          autoComplete="off"
          style={{ position: 'absolute', opacity: 0, width: 0, height: 0, pointerEvents: 'none' }}
          value={value || ''}
          onChange={() => {}}
          required={required}
        />
      )}

      <button
        type="button"
        disabled={disabled}
        onClick={() => !disabled && setOpen((o) => !o)}
        className={`flex items-center justify-between gap-2 text-left transition-all outline-none ${
          className
            ? className
            : compact
            ? `px-3 py-1.5 rounded-xl text-xs font-black ${
                isDark ? 'bg-transparent text-white hover:text-blue-400' : 'bg-transparent text-slate-800 hover:text-blue-600'
              }`
            : `w-full px-4 py-3 rounded-2xl border font-bold text-xs ${
                isDark
                  ? 'bg-zinc-900 border-white/10 text-white hover:border-blue-500/50'
                  : 'bg-white border-slate-200 text-slate-800 hover:border-blue-500'
              }`
        } ${disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`}
      >
        <span className={`flex items-center gap-2 truncate ${value ? '' : 'text-zinc-500 font-semibold'}`}>
          {!compact && <CalendarIcon size={15} className="text-blue-500 shrink-0" />}
          <span>{value ? formatDisplay(value) : placeholder}</span>
        </span>
        {value && !required && !compact && (
          <span
            role="button"
            tabIndex={-1}
            onClick={(e) => {
              e.stopPropagation();
              emitChange('');
            }}
            className="p-0.5 rounded-full text-zinc-500 hover:text-rose-400 transition-colors"
            title="Clear date"
          >
            <X size={13} />
          </span>
        )}
      </button>

      {typeof document !== 'undefined' && popoverContent ? createPortal(popoverContent, document.body) : null}
    </div>
  );
};

export default ClinicalDatePicker;
