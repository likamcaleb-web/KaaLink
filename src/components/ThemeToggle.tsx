import React from 'react';
import { Monitor, Moon, Sun } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import type { ThemePreference } from '../types/kaalink';

interface ThemeToggleProps {
  onSelectTheme?: (pref: ThemePreference) => void;
  variant?: 'segmented' | 'compact';
}

export const ThemeToggle: React.FC<ThemeToggleProps> = ({
  onSelectTheme,
  variant = 'segmented',
}) => {
  const { preference, resolvedTheme, setPreference } = useTheme();

  const handleSelect = (next: ThemePreference) => {
    setPreference(next);
    onSelectTheme?.(next);
  };

  if (variant === 'compact') {
    const nextPref: ThemePreference = resolvedTheme === 'dark' ? 'light' : 'dark';
    return (
      <button
        type="button"
        onClick={() => handleSelect(nextPref)}
        aria-label={`Switch to ${nextPref} mode`}
        className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#101B2B] text-[#101B2B] dark:text-[#F4F6F8] hover:bg-slate-50 dark:hover:bg-slate-800/80 transition shrink-0"
      >
        {resolvedTheme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
      </button>
    );
  }

  const options: { value: ThemePreference; label: string; icon: React.ReactNode }[] = [
    { value: 'light', label: 'Light', icon: <Sun className="h-3.5 w-3.5" /> },
    { value: 'dark', label: 'Dark', icon: <Moon className="h-3.5 w-3.5" /> },
    { value: 'system', label: 'System', icon: <Monitor className="h-3.5 w-3.5" /> },
  ];

  return (
    <div
      role="group"
      aria-label="Theme preference"
      className="inline-flex items-center gap-1 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-[#0B131F] p-1"
    >
      {options.map((opt) => {
        const active = preference === opt.value;
        return (
          <button
            key={opt.value}
            type="button"
            onClick={() => handleSelect(opt.value)}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition whitespace-nowrap shrink-0 min-h-[34px] ${
              active
                ? 'bg-white dark:bg-[#162336] text-[#101B2B] dark:text-[#F4F6F8] shadow-sm'
                : 'text-[#5B6B7D] dark:text-[#8B9AAA] hover:text-[#101B2B] dark:hover:text-[#F4F6F8]'
            }`}
          >
            {opt.icon}
            <span>{opt.label}</span>
          </button>
        );
      })}
    </div>
  );
};
