import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';
import { AlertTriangle, CheckCircle2, Copy, Info, Search, X } from 'lucide-react';
import { cn } from '../../lib/utils';

// ── Theme ─────────────────────────────────────────────────────────────────────
// Full class strings (not built dynamically) so Tailwind keeps them in the build.
export interface StaffTheme {
  role: 'admin' | 'clinician';
  solid: string;       // filled buttons, active nav
  solidHover: string;
  soft: string;        // tinted backgrounds
  text: string;        // accent text
  textStrong: string;
  border: string;
  ring: string;
  dot: string;
}

export const THEMES: Record<'admin' | 'clinician', StaffTheme> = {
  admin: {
    role: 'admin',
    solid: 'bg-indigo-600 text-white',
    solidHover: 'hover:bg-indigo-700',
    soft: 'bg-indigo-50',
    text: 'text-indigo-600',
    textStrong: 'text-indigo-800',
    border: 'border-indigo-200',
    ring: 'focus:ring-indigo-500/30 focus:border-indigo-500',
    dot: 'bg-indigo-500'
  },
  clinician: {
    role: 'clinician',
    solid: 'bg-emerald-600 text-white',
    solidHover: 'hover:bg-emerald-700',
    soft: 'bg-emerald-50',
    text: 'text-emerald-600',
    textStrong: 'text-emerald-800',
    border: 'border-emerald-200',
    ring: 'focus:ring-emerald-500/30 focus:border-emerald-500',
    dot: 'bg-emerald-500'
  }
};

const ThemeContext = createContext<StaffTheme>(THEMES.admin);
export const StaffThemeProvider = ThemeContext.Provider;
export const useStaffTheme = () => useContext(ThemeContext);

// ── Layout pieces ─────────────────────────────────────────────────────────────
export function Card({ className, children, ...rest }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={cn('bg-white rounded-2xl border border-slate-200 shadow-sm', className)} {...rest}>
      {children}
    </div>
  );
}

export function CardHeader({ icon: Icon, title, subtitle, action }: {
  icon?: React.ComponentType<{ className?: string }>;
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  action?: React.ReactNode;
}) {
  const theme = useStaffTheme();
  return (
    <div className="px-4 sm:px-5 py-3.5 border-b border-slate-100 flex items-center justify-between gap-3">
      <div className="flex items-center gap-2.5 min-w-0">
        {Icon && (
          <span className={cn('w-8 h-8 rounded-lg flex items-center justify-center shrink-0', theme.soft)}>
            <Icon className={cn('w-4 h-4', theme.text)} />
          </span>
        )}
        <div className="min-w-0">
          <h3 className="font-bold text-sm text-slate-900 truncate">{title}</h3>
          {subtitle && <p className="text-[11px] text-slate-500 truncate">{subtitle}</p>}
        </div>
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

export function SectionTitle({ children, action }: { children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-2 mb-2.5 px-0.5">
      <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider">{children}</h3>
      {action}
    </div>
  );
}

export type Tone = 'success' | 'danger' | 'warning' | 'info' | 'neutral' | 'accent';

export function StatCard({ label, value, icon: Icon, tone = 'accent', hint, onClick }: {
  label: string;
  value: React.ReactNode;
  icon: React.ComponentType<{ className?: string }>;
  tone?: Tone;
  hint?: string;
  onClick?: () => void;
}) {
  const theme = useStaffTheme();
  const toneCls: Record<Tone, string> = {
    success: 'bg-emerald-50 text-emerald-600',
    danger: 'bg-red-50 text-red-600',
    warning: 'bg-amber-50 text-amber-600',
    info: 'bg-sky-50 text-sky-600',
    neutral: 'bg-slate-100 text-slate-600',
    accent: cn(theme.soft, theme.text)
  };
  const Comp: any = onClick ? 'button' : 'div';
  return (
    <Comp
      onClick={onClick}
      className={cn(
        'bg-white rounded-2xl border border-slate-200 shadow-sm p-3.5 sm:p-4 text-left w-full',
        onClick && 'hover:shadow-md hover:border-slate-300 transition-all active:scale-[0.98] cursor-pointer'
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <p className="text-[11px] font-semibold text-slate-500 leading-tight">{label}</p>
        <span className={cn('w-8 h-8 rounded-lg flex items-center justify-center shrink-0', toneCls[tone])}>
          <Icon className="w-4 h-4" />
        </span>
      </div>
      <p className="text-2xl sm:text-[28px] font-extrabold text-slate-900 mt-1 leading-none tabular-nums">{value}</p>
      {hint && <p className="text-[10px] text-slate-400 mt-1.5 truncate">{hint}</p>}
    </Comp>
  );
}

export function EmptyState({ icon: Icon, title, hint, action }: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  hint?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="py-10 px-6 text-center">
      <div className="w-12 h-12 rounded-2xl bg-slate-100 mx-auto flex items-center justify-center">
        <Icon className="w-6 h-6 text-slate-400" />
      </div>
      <p className="mt-3 text-sm font-semibold text-slate-700">{title}</p>
      {hint && <p className="mt-1 text-xs text-slate-500 max-w-xs mx-auto">{hint}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

// ── Controls ──────────────────────────────────────────────────────────────────
type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'soft';

export function Button({ variant = 'primary', size = 'md', icon: Icon, className, children, ...rest }:
  React.ButtonHTMLAttributes<HTMLButtonElement> & {
    variant?: ButtonVariant;
    size?: 'sm' | 'md' | 'lg';
    icon?: React.ComponentType<{ className?: string }>;
  }) {
  const theme = useStaffTheme();
  const variants: Record<ButtonVariant, string> = {
    primary: cn(theme.solid, theme.solidHover, 'shadow-sm'),
    secondary: 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-50',
    ghost: 'text-slate-600 hover:bg-slate-100',
    danger: 'bg-red-600 text-white hover:bg-red-700 shadow-sm',
    soft: cn(theme.soft, theme.textStrong, 'hover:brightness-95')
  };
  const sizes = {
    sm: 'text-xs px-2.5 py-1.5 gap-1.5 rounded-lg min-h-[32px]',
    md: 'text-sm px-3.5 py-2.5 gap-2 rounded-xl min-h-[40px]',
    lg: 'text-sm px-4 py-3 gap-2 rounded-xl min-h-[48px]'
  };
  return (
    <button
      type="button"
      className={cn(
        'inline-flex items-center justify-center font-bold transition-all active:scale-[0.97] disabled:opacity-50 disabled:pointer-events-none cursor-pointer whitespace-nowrap',
        variants[variant], sizes[size], className
      )}
      {...rest}
    >
      {Icon && <Icon className={size === 'sm' ? 'w-3.5 h-3.5' : 'w-4 h-4'} />}
      {children}
    </button>
  );
}

export function useInputClass() {
  const theme = useStaffTheme();
  return cn(
    'w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 bg-white text-slate-900 placeholder:text-slate-400',
    'focus:outline-none focus:ring-2 transition-all min-h-[44px]',
    theme.ring
  );
}

export function Field({ label, hint, required, children, className }: {
  label: string;
  hint?: React.ReactNode;
  required?: boolean;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <label className={cn('block', className)}>
      <span className="block text-xs font-semibold text-slate-700 mb-1.5">
        {label} {required && <span className="text-red-500">*</span>}
      </span>
      {children}
      {hint && <span className="block text-[11px] text-slate-500 mt-1">{hint}</span>}
    </label>
  );
}

export function SearchInput({ value, onChange, placeholder }: {
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
}) {
  const inputCls = useInputClass();
  return (
    <div className="relative">
      <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className={cn(inputCls, 'pl-10 pr-9')}
      />
      {value && (
        <button
          type="button"
          onClick={() => onChange('')}
          className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-slate-400 hover:bg-slate-100"
          aria-label="Clear search"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      )}
    </div>
  );
}

export function Segmented<T extends string>({ value, onChange, options, className }: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: string; icon?: React.ComponentType<{ className?: string }> }[];
  className?: string;
}) {
  const theme = useStaffTheme();
  return (
    <div className={cn('flex gap-1 p-1 bg-slate-100 rounded-xl overflow-x-auto no-scrollbar', className)}>
      {options.map(o => (
        <button
          key={o.value}
          type="button"
          onClick={() => onChange(o.value)}
          className={cn(
            'flex-1 min-w-fit inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-bold rounded-lg transition-all whitespace-nowrap',
            value === o.value ? cn('bg-white shadow-sm', theme.textStrong) : 'text-slate-500 hover:text-slate-700'
          )}
        >
          {o.icon && <o.icon className="w-3.5 h-3.5" />}
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function FilterChips<T extends string>({ value, onChange, options }: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: string; count?: number }[];
}) {
  const theme = useStaffTheme();
  return (
    <div className="flex gap-2 overflow-x-auto md:overflow-visible md:flex-wrap no-scrollbar -mx-1 px-1 pb-0.5">
      {options.map(o => {
        const active = value === o.value;
        return (
          <button
            key={o.value}
            type="button"
            onClick={() => onChange(o.value)}
            className={cn(
              'shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold border transition-all',
              active ? cn(theme.solid, 'border-transparent') : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300'
            )}
          >
            {o.label}
            {o.count !== undefined && (
              <span className={cn('px-1.5 rounded-full text-[10px] tabular-nums', active ? 'bg-white/25' : 'bg-slate-100 text-slate-500')}>
                {o.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

export function Badge({ tone = 'neutral', children, className }: { tone?: Tone; children: React.ReactNode; className?: string }) {
  const theme = useStaffTheme();
  const tones: Record<Tone, string> = {
    success: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    danger: 'bg-red-50 text-red-700 border-red-200',
    warning: 'bg-amber-50 text-amber-800 border-amber-200',
    info: 'bg-sky-50 text-sky-700 border-sky-200',
    neutral: 'bg-slate-50 text-slate-600 border-slate-200',
    accent: cn(theme.soft, theme.textStrong, theme.border)
  };
  return (
    <span className={cn('inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full border whitespace-nowrap', tones[tone], className)}>
      {children}
    </span>
  );
}

export function Avatar({ name, className }: { name: string; className?: string }) {
  const theme = useStaffTheme();
  const letters = name.split(/\s+/).filter(Boolean).map(n => n[0]).join('').slice(0, 2).toUpperCase();
  return (
    <span className={cn('w-10 h-10 rounded-full flex items-center justify-center text-xs font-bold shrink-0', theme.soft, theme.textStrong, className)}>
      {letters || '?'}
    </span>
  );
}

export function Alert({ tone, children }: { tone: 'danger' | 'success' | 'info' | 'warning'; children: React.ReactNode }) {
  const map = {
    danger: { cls: 'bg-red-50 text-red-700 border-red-200', Icon: AlertTriangle },
    warning: { cls: 'bg-amber-50 text-amber-800 border-amber-200', Icon: AlertTriangle },
    success: { cls: 'bg-emerald-50 text-emerald-700 border-emerald-200', Icon: CheckCircle2 },
    info: { cls: 'bg-sky-50 text-sky-800 border-sky-200', Icon: Info }
  }[tone];
  return (
    <div className={cn('p-3 rounded-xl border text-xs flex items-start gap-2', map.cls)} role={tone === 'danger' ? 'alert' : 'status'}>
      <map.Icon className="w-4 h-4 shrink-0 mt-px" />
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}

/** Shows a one-time password once, with copy, so staff can hand it to the account owner. */
export function CredentialNotice({ name, phone, password, onDone }: {
  name: string;
  phone: string;
  password: string;
  onDone?: () => void;
}) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(`Enat Agar\n${name}\nPhone: ${phone}\nPassword: ${password}`);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard unavailable (e.g. insecure origin); the password stays visible to copy by hand.
    }
  };
  return (
    <div className="p-4 rounded-2xl border-2 border-dashed border-emerald-300 bg-emerald-50 space-y-3">
      <div className="flex items-center gap-2 text-emerald-800 font-bold text-sm">
        <CheckCircle2 className="w-5 h-5" /> Account created
      </div>
      <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1.5 text-sm">
        <dt className="text-slate-500">Name</dt><dd className="font-semibold text-slate-900 break-words">{name}</dd>
        <dt className="text-slate-500">Phone</dt><dd className="font-semibold text-slate-900">{phone}</dd>
        <dt className="text-slate-500">Password</dt>
        <dd><code className="font-mono font-bold text-base bg-white px-2 py-0.5 rounded-lg border border-emerald-200 select-all">{password}</code></dd>
      </dl>
      <p className="text-[11px] text-emerald-900/80">This password is shown only once. Give it to the account owner and ask them to change it after signing in.</p>
      <div className="flex gap-2">
        <Button variant="secondary" size="sm" icon={Copy} onClick={copy}>{copied ? 'Copied ✓' : 'Copy'}</Button>
        {onDone && <Button size="sm" onClick={onDone}>Done</Button>}
      </div>
    </div>
  );
}

// ── Sheet: bottom sheet on phones, side panel on desktop ─────────────────────
export function Sheet({ open, onClose, title, subtitle, children, footer, wide }: {
  open: boolean;
  onClose: () => void;
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  children: React.ReactNode;
  footer?: React.ReactNode;
  wide?: boolean;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [open, onClose]);

  if (typeof document === 'undefined') return null;
  return createPortal(
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[120] flex items-end md:items-stretch md:justify-end print:hidden" role="dialog" aria-modal="true">
          <motion.div
            className="absolute inset-0 bg-slate-900/50 backdrop-blur-[2px]"
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            onClick={onClose}
          />
          <motion.div
            initial={{ y: 40, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 40, opacity: 0 }}
            transition={{ type: 'spring', damping: 30, stiffness: 320 }}
            className={cn(
              'relative bg-slate-50 w-full flex flex-col shadow-2xl',
              'max-h-[92dvh] rounded-t-3xl md:rounded-none md:max-h-none md:h-full',
              wide ? 'md:max-w-2xl' : 'md:max-w-lg'
            )}
          >
            <div className="md:hidden flex justify-center pt-2.5 pb-1">
              <span className="w-10 h-1.5 rounded-full bg-slate-300" />
            </div>
            <div className="px-4 sm:px-5 py-3 md:py-4 bg-white border-b border-slate-200 flex items-start justify-between gap-3 shrink-0 md:rounded-none rounded-t-3xl">
              <div className="min-w-0">
                <h2 className="font-bold text-base text-slate-900 break-words">{title}</h2>
                {subtitle && <div className="text-xs text-slate-500 mt-0.5">{subtitle}</div>}
              </div>
              <button type="button" onClick={onClose} className="p-2 -mr-2 rounded-xl hover:bg-slate-100 shrink-0" aria-label="Close">
                <X className="w-5 h-5 text-slate-500" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto overscroll-contain p-4 sm:p-5">{children}</div>
            {footer && <div className="shrink-0 p-3 sm:p-4 bg-white border-t border-slate-200 safe-bottom">{footer}</div>}
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body
  );
}

// ── Toasts ────────────────────────────────────────────────────────────────────
interface ToastItem { id: number; message: string; tone: 'success' | 'danger' | 'info' }
const ToastContext = createContext<(message: string, tone?: ToastItem['tone']) => void>(() => {});
export const useToast = () => useContext(ToastContext);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const show = useCallback((message: string, tone: ToastItem['tone'] = 'success') => {
    const id = Date.now() + Math.random();
    setItems(prev => [...prev.slice(-2), { id, message, tone }]);
    setTimeout(() => setItems(prev => prev.filter(t => t.id !== id)), 3500);
  }, []);
  return (
    <ToastContext.Provider value={show}>
      {children}
      {typeof document !== 'undefined' && createPortal(
        <div className="fixed z-[200] left-1/2 -translate-x-1/2 bottom-24 md:bottom-6 w-[calc(100%-2rem)] max-w-sm space-y-2 pointer-events-none print:hidden" aria-live="polite">
          <AnimatePresence>
            {items.map(t => (
              <motion.div
                key={t.id}
                initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 12 }}
                className={cn(
                  'px-4 py-3 rounded-xl shadow-lg text-sm font-semibold flex items-center gap-2',
                  t.tone === 'danger' ? 'bg-red-600 text-white' : t.tone === 'info' ? 'bg-slate-800 text-white' : 'bg-emerald-600 text-white'
                )}
              >
                {t.tone === 'danger' ? <AlertTriangle className="w-4 h-4 shrink-0" /> : <CheckCircle2 className="w-4 h-4 shrink-0" />}
                <span className="min-w-0">{t.message}</span>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>,
        document.body
      )}
    </ToastContext.Provider>
  );
}

export function LoadingBlock({ label = 'Loading...' }: { label?: string }) {
  return (
    <div className="py-16 flex flex-col items-center gap-3 text-slate-400" role="status">
      <span className="w-8 h-8 rounded-full border-[3px] border-slate-200 border-t-slate-500 animate-spin" />
      <span className="text-xs font-medium">{label}</span>
    </div>
  );
}
