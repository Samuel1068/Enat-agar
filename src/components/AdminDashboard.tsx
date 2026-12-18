import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'motion/react';
import {
  Shield,
  Users,
  Stethoscope,
  AlertTriangle,
  Calendar,
  UserPlus,
  Search,
  ChevronRight,
  ChevronDown,
  Phone,
  Activity,
  X,
  Plus,
  Trash2,
  Building2,
  Clock,
  CheckCircle2,
  BarChart3,
  Settings,
  ClipboardList,
  Menu,
} from 'lucide-react';
import { api } from '../api';
import { User, AdminStats, CustomHoliday } from '../types';
import { formatEC, formatLocalYMD, parseLocalYMD, setCustomHolidays } from '../lib/ethiopian-calendar';
import { EthiopianDatePicker } from './EthiopianDatePicker';
import { cn } from '../lib/utils';

// ── Theme constants ──────────────────────────────────────────────────────────
const COLORS = {
  primary: '#4F46E5',
  primaryDark: '#3730A3',
  primaryLight: '#EEF2FF',
  accent: '#6366F1',
  bg: '#F8FAFC',
  card: '#FFFFFF',
  text: '#1E293B',
  muted: '#64748B',
  border: '#C7D2FE',
  danger: '#EF4444',
  warning: '#F59E0B',
  success: '#10B981',
};

type AdminView = 'overview' | 'patients' | 'clinicians' | 'holidays';

interface AdminDashboardProps {
  currentUser: User;
}

export const AdminDashboard: React.FC<AdminDashboardProps> = ({ currentUser }) => {
  const [view, setView] = useState<AdminView>('overview');
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [patients, setPatients] = useState<any[]>([]);
  const [clinicians, setClinicians] = useState<any[]>([]);
  const [holidays, setHolidays] = useState<CustomHoliday[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');

  // Holiday management state
  const [holidayName, setHolidayName] = useState('');
  const [holidayCalendarType, setHolidayCalendarType] = useState<'ethiopian' | 'gregorian'>('ethiopian');
  const [holidayDateYMD, setHolidayDateYMD] = useState(() => formatLocalYMD(new Date()));
  const [holidaySaving, setHolidaySaving] = useState(false);
  const [holidayError, setHolidayError] = useState<string | null>(null);
  const [holidaySuccess, setHolidaySuccess] = useState<string | null>(null);

  // Expanded clinician dropdown
  const [expandedClinicianId, setExpandedClinicianId] = useState<number | null>(null);

  // New clinician modal
  const [showAddClinicianModal, setShowAddClinicianModal] = useState(false);
  const [newPhone, setNewPhone] = useState('');
  const [newName, setNewName] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newIdNumber, setNewIdNumber] = useState('');
  const [newSpecialty, setNewSpecialty] = useState('Midwife Specialist');
  const [newFacility, setNewFacility] = useState('Addis Ababa Health Center');
  const [formError, setFormError] = useState<string | null>(null);
  const [formSuccess, setFormSuccess] = useState<string |null>(null);

  // Mobile sidebar
  const [sidebarOpen, setSidebarOpen] = useState(false);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    setLoading(true);
    try {
      const [statsRes, patientsRes, cliniciansRes, holidaysRes] = await Promise.all([
        api.getAdminOverview().catch(() => ({ stats: { totalPatients: 0, totalClinicians: 0, missedAppointments: 0, scheduledAppointments: 0 } })),
        api.getAllPatients().catch(() => ({ patients: [] })),
        api.getAllClinicians().catch(() => ({ clinicians: [] })),
        api.getHolidays().catch(() => ({ holidays: [] }))
      ]);
      setStats(statsRes.stats);
      setPatients(patientsRes.patients || []);
      setClinicians(cliniciansRes.clinicians || []);
      const fetchedHolidays = holidaysRes.holidays || [];
      setHolidays(fetchedHolidays);
      setCustomHolidays(fetchedHolidays);
    } catch (err: any) {
      console.error('Failed to load admin data', err);
    } finally {
      setLoading(false);
    }
  };

  const handleSaveHoliday = async (e: React.FormEvent) => {
    e.preventDefault();
    setHolidayError(null);
    setHolidaySuccess(null);
    if (!holidayName.trim()) {
      setHolidayError('የበዓሉን ስም ያስገቡ');
      return;
    }
    setHolidaySaving(true);
    try {
      await api.createHoliday({ name: holidayName.trim(), holiday_date: holidayDateYMD, calendar_type: holidayCalendarType });
      const res = await api.getHolidays();
      const updated = res.holidays || [];
      setHolidays(updated);
      setCustomHolidays(updated);
      setHolidayName('');
      setHolidaySuccess('በዓሉ በተሳካ ሁኔታ ተመዝግቧል');
    } catch (err: any) {
      setHolidayError(err.message || 'በዓሉን መመዝገብ አልተቻለም');
    } finally {
      setHolidaySaving(false);
    }
  };

  const handleDeleteHoliday = async (id?: number) => {
    if (!id) return;
    try {
      await api.deleteHoliday(id);
      const updated = holidays.filter(h => h.id !== id);
      setHolidays(updated);
      setCustomHolidays(updated);
    } catch (err: any) {
      setHolidayError(err.message || 'በዓሉን ማጥፋት አልተቻለም');
    }
  };

  const handleCreateClinician = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setFormSuccess(null);
    try {
      await api.createClinician({
        phone: newPhone,
        name: newName,
        password: newPassword,
        id_number: newIdNumber || undefined,
        specialty: newSpecialty,
        facility_name: newFacility
      });
      setFormSuccess('የጤና ባለሙያ አካውንት በተሳካ ሁኔታ ተፈጥሯል!');
      setNewPhone(''); setNewName(''); setNewPassword('');
      await loadData();
      setTimeout(() => setShowAddClinicianModal(false), 1500);
    } catch (err: any) {
      setFormError(err.message || 'አካውንቱን መፍጠር አልተቻለም');
    }
  };

  const filteredPatients = patients.filter(p =>
    p.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    p.phone?.includes(searchTerm) ||
    (p.id_number && p.id_number.toLowerCase().includes(searchTerm.toLowerCase()))
  );

  const filteredClinicians = clinicians.filter(c =>
    c.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    c.phone?.includes(searchTerm) ||
    c.facility_name?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  // ── Sidebar Nav ──────────────────────────────────────────────────────────
  const navItems: { id: AdminView; label: string; icon: any; badge?: number }[] = [
    { id: 'overview', label: 'አጠቃላይ እይታ', icon: BarChart3 },
    { id: 'patients', label: 'ታካሚዎች', icon: Users, badge: patients.length },
    { id: 'clinicians', label: 'ባለሙያዎች', icon: Stethoscope, badge: clinicians.length },
    { id: 'holidays', label: 'በዓላት', icon: Calendar, badge: holidays.length },
  ];

  const renderNavItem = (item: typeof navItems[0]) => (
    <button
      key={item.id}
      onClick={() => { setView(item.id); setSidebarOpen(false); }}
      className={cn(
        'sidebar-item w-full',
        view === item.id
          ? 'text-white shadow-md'
          : 'text-gray-700 hover:bg-indigo-50'
      )}
      style={view === item.id ? { backgroundColor: COLORS.primary } : {}}
    >
      <item.icon className="w-5 h-5 shrink-0" />
      <span className="font-semibold text-sm">{item.label}</span>
      {item.badge !== undefined && view !== item.id && (
        <span className="ml-auto text-[10px] font-bold bg-indigo-100 text-indigo-700 px-2 py-0.5 rounded-full">
          {item.badge}
        </span>
      )}
    </button>
  );

  // ── Stat Card Component ──────────────────────────────────────────────────
  const StatCard = ({ label, value, icon: Icon, color, subtext }: {
    label: string; value: string | number; icon: any; color: string; subtext?: string;
  }) => (
    <div className="bg-white rounded-2xl border border-indigo-100 p-4 shadow-sm">
      <div className="flex items-center justify-between">
        <div className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0" style={{ backgroundColor: `${color}15` }}>
          <Icon className="w-5 h-5" style={{ color }} />
        </div>
      </div>
      <p className="text-2xl font-extrabold mt-3 text-gray-900">{value}</p>
      <p className="text-[11px] text-gray-500 font-medium">{label}</p>
      {subtext && <p className="text-[10px] text-gray-400 mt-0.5">{subtext}</p>}
    </div>
  );

  // ── Overview View ────────────────────────────────────────────────────────
  const renderOverview = () => (
    <div className="space-y-5">
      {/* Header */}
      <div className="rounded-2xl p-5 sm:p-6 text-white relative overflow-hidden"
        style={{ background: `linear-gradient(135deg, ${COLORS.primaryDark}, ${COLORS.primary})` }}>
        <div className="absolute top-0 right-0 w-32 h-32 bg-white/10 rounded-full -translate-y-1/2 translate-x-1/4" />
        <div className="relative z-10">
          <p className="text-indigo-200 text-[10px] font-bold uppercase tracking-widest">ዋና አስተዳዳሪ ፖርታል</p>
          <h2 className="text-lg sm:text-xl font-bold mt-1">{currentUser.name}</h2>
          <p className="text-xs text-indigo-200 mt-0.5">ሁሉንም ታካሚዎች፣ ባለሙያዎች እና የቀጠሮ መረጃዎችን መቆጣጠሪያ</p>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <StatCard label="ጠቅላላ ታካሚዎች" value={stats?.totalPatients ?? patients.length} icon={Users} color={COLORS.primary} subtext="በሲስተሙ የተመዘገቡ" />
        <StatCard label="የጤና ባለሙያዎች" value={stats?.totalClinicians ?? clinicians.length} icon={Stethoscope} color={COLORS.success} subtext="አዋላጆችና ዶክተሮች" />
        <StatCard label="ያመለጡ ቀጠሮዎች" value={stats?.missedAppointments ?? 0} icon={AlertTriangle} color={COLORS.danger} subtext="ልዩ ክትትል የሚሹ" />
        <StatCard label="ቀጣይ ቀጠሮዎች" value={stats?.scheduledAppointments ?? 0} icon={Calendar} color={COLORS.accent} subtext="የታቀዱ ANC ቀጠሮዎች" />
      </div>

      {/* Quick Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="bg-white rounded-2xl border border-indigo-100 shadow-sm p-5 space-y-3">
          <h4 className="font-bold text-sm text-gray-800 flex items-center gap-2">
            <Users className="w-4 h-4 text-indigo-600" />
            በቅርብ የተመዘገቡ ታካሚዎች
          </h4>
          <div className="divide-y divide-gray-50">
            {patients.slice(0, 5).map((p) => (
              <div key={p.id} className="py-2.5 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <span className="font-bold text-gray-900 text-xs truncate block">{p.name}</span>
                  <span className="text-gray-500 text-[11px]">{p.phone}</span>
                </div>
                <span className="text-xs font-bold shrink-0" style={{ color: COLORS.primary }}>{p.ga_weeks || 0} ሳምንት</span>
              </div>
            ))}
            {patients.length === 0 && <p className="text-xs text-gray-400 italic">ምንም ታካሚ የለም</p>}
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-indigo-100 shadow-sm p-5 space-y-3">
          <h4 className="font-bold text-sm text-gray-800 flex items-center gap-2">
            <Stethoscope className="w-4 h-4 text-emerald-600" />
            ባለሙያዎች እና የታካሚ ብዛት
          </h4>
          <div className="divide-y divide-gray-50">
            {clinicians.slice(0, 5).map((c) => (
              <div key={c.id} className="py-2.5 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <span className="font-bold text-gray-900 text-xs truncate block">{c.name}</span>
                  <span className="text-gray-500 text-[11px] truncate">{c.facility_name}</span>
                </div>
                <span className="bg-indigo-50 text-indigo-700 text-[11px] font-bold px-2.5 py-1 rounded-lg shrink-0">
                  {c.patient_count || 0} ታካሚዎች
                </span>
              </div>
            ))}
            {clinicians.length === 0 && <p className="text-xs text-gray-400 italic">ምንም ባለሙያ የለም</p>}
          </div>
        </div>
      </div>
    </div>
  );

  // ── Patients View ────────────────────────────────────────────────────────
  const renderPatientsView = () => (
    <div className="space-y-4">
      <div className="bg-white rounded-2xl border border-indigo-100 p-3 shadow-sm">
        <div className="relative">
          <Search className="w-4 h-4 absolute left-3.5 top-3 text-gray-400" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="ሁሉንም ታካሚዎች በስም፣ በስልክ ወይም በመለያ ቁጥር ፈልግ..."
            className="w-full pl-10 pr-4 py-2 text-sm rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500"
          />
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-indigo-100 shadow-sm overflow-hidden">
        <div className="p-4 border-b border-indigo-50">
          <span className="font-bold text-sm text-gray-800">የታካሚዎች ዝርዝር ማውጫ ({filteredPatients.length})</span>
        </div>

        {filteredPatients.length === 0 ? (
          <div className="p-8 text-center text-xs text-gray-400">
            ምንም የተመዘገበ ታካሚ አልተገኘም።
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs min-w-[600px]">
              <thead className="bg-indigo-50/50 text-gray-600 font-semibold uppercase tracking-wider text-[10px]">
                <tr>
                  <th className="p-3.5">የታካሚ ስም</th>
                  <th className="p-3.5">ስልክ ቁጥር</th>
                  <th className="p-3.5">እድሜ</th>
                  <th className="p-3.5">የእርግዝና ሳምንት</th>
                  <th className="p-3.5">የተመደበለት ባለሙያ</th>
                  <th className="p-3.5">ሁኔታ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {filteredPatients.map((p) => {
                  const clinicianNames = p.clinicians?.map((c: any) => c.name).join(', ') || 'አልተመደበም';
                  return (
                    <tr key={p.id} className="hover:bg-indigo-50/30 transition-colors">
                      <td className="p-3.5 font-bold text-gray-900">{p.name}</td>
                      <td className="p-3.5 text-gray-600">{p.phone}</td>
                      <td className="p-3.5 text-gray-600">{p.age ? `${p.age} ዓመት` : '-'}</td>
                      <td className="p-3.5 font-bold" style={{ color: COLORS.primary }}>{p.ga_weeks || 0} ሳምንት</td>
                      <td className="p-3.5">
                        <span className="inline-flex items-center gap-1 bg-emerald-50 text-emerald-800 px-2 py-0.5 rounded-md font-medium text-[11px]">
                          <Stethoscope className="w-3 h-3 text-emerald-600" />
                          {clinicianNames}
                        </span>
                      </td>
                      <td className="p-3.5">
                        {p.risk_notes ? (
                          <span className="text-amber-700 bg-amber-50 px-2 py-0.5 rounded-md font-medium text-[11px] inline-flex items-center gap-1">
                            <AlertTriangle className="w-3 h-3 text-amber-500" />
                            ጥንቃቄ
                          </span>
                        ) : (
                          <span className="text-gray-400 text-[11px]">መደበኛ</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );

  // ── Clinicians View ──────────────────────────────────────────────────────
  const renderCliniciansView = () => (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="font-bold text-sm text-gray-800 flex items-center gap-2">
          <Stethoscope className="w-4 h-4 text-indigo-600" />
          የጤና ባለሙያዎች ({filteredClinicians.length})
        </h3>
        <button
          onClick={() => { setShowAddClinicianModal(true); setFormError(null); setFormSuccess(null); }}
          className="text-xs font-bold text-white px-3 py-2 rounded-xl flex items-center gap-1.5 shadow-sm hover:brightness-110 transition-all"
          style={{ backgroundColor: COLORS.primary }}
        >
          <Plus className="w-3.5 h-3.5" />
          ባለሙያ ጨምር
        </button>
      </div>

      {filteredClinicians.length === 0 ? (
        <div className="bg-white rounded-2xl border border-indigo-100 shadow-sm p-8 text-center text-gray-400 text-xs">
          ምንም የተመዘገበ ባለሙያ አልተገኘም።
        </div>
      ) : (
        <div className="space-y-3">
          {filteredClinicians.map((clinician) => {
            const isExpanded = expandedClinicianId === clinician.id;
            const clinicianPatients: any[] = clinician.patients || [];
            return (
              <div key={clinician.id} className="bg-white rounded-2xl border border-indigo-100 shadow-sm overflow-hidden">
                <button
                  onClick={() => setExpandedClinicianId(isExpanded ? null : clinician.id)}
                  className="w-full p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 cursor-pointer hover:bg-indigo-50/50 transition-colors text-left"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0" style={{ backgroundColor: `${COLORS.primary}15`, color: COLORS.primary }}>
                      <Stethoscope className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <h4 className="font-bold text-sm text-gray-900 break-words">{clinician.name}</h4>
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-gray-500 mt-0.5">
                        <span>{clinician.specialty}</span>
                        <span>&bull;</span>
                        <span>{clinician.facility_name}</span>
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <span className="text-xs font-bold px-3 py-1 rounded-full" style={{ backgroundColor: `${COLORS.primary}10`, color: COLORS.primary }}>
                      {clinicianPatients.length} ታካሚዎች
                    </span>
                    {isExpanded ? <ChevronDown className="w-4 h-4 text-gray-400" /> : <ChevronRight className="w-4 h-4 text-gray-400" />}
                  </div>
                </button>

                {isExpanded && (
                  <div className="p-4 bg-indigo-50/30 border-t border-indigo-100 space-y-2">
                    <p className="text-[10px] font-bold text-gray-500 uppercase tracking-wider">
                      የባለሙያው ታካሚዎች ({clinicianPatients.length})
                    </p>
                    {clinicianPatients.length === 0 ? (
                      <p className="text-xs text-gray-400 italic py-2">ለዚህ ባለሙያ የተመደበ ታካሚ የለም።</p>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {clinicianPatients.map((pat: any) => (
                          <div key={pat.id} className="p-2.5 bg-white rounded-xl border border-indigo-100 text-xs flex items-center justify-between">
                            <div>
                              <span className="font-bold text-gray-900">{pat.name}</span>
                              <span className="text-gray-500 block text-[11px]">{pat.phone}</span>
                            </div>
                            <span className="text-indigo-700 font-bold text-[11px] shrink-0">
                              {pat.age ? `${pat.age} ዓመት` : 'ንቁ'}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );

  // ── Holidays View ────────────────────────────────────────────────────────
  const renderHolidaysView = () => (
    <div className="space-y-5">
      <div className="bg-white rounded-2xl border border-indigo-100 shadow-sm p-5 space-y-4">
        <div>
          <h4 className="font-bold text-sm text-gray-900 flex items-center gap-2">
            <Calendar className="w-4 h-4 text-indigo-600" />
            የበዓላት ቀን መመዝገቢያ
          </h4>
          <p className="text-xs text-gray-500 mt-1">በበዓል ቀናት የሚውሉ የANC ቀጠሮዎች በራስ-ሰር ወደ ቀጣዩ የስራ ቀን ይሸጋገራሉ።</p>
        </div>

        {holidayError && <div className="p-3 bg-red-50 text-red-600 rounded-xl text-xs">{holidayError}</div>}
        {holidaySuccess && <div className="p-3 bg-emerald-50 text-emerald-700 rounded-xl text-xs">{holidaySuccess}</div>}

        <form onSubmit={handleSaveHoliday} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1">የበዓሉ ስም *</label>
            <input type="text" required value={holidayName} onChange={(e) => setHolidayName(e.target.value)}
              placeholder="ለምሳሌ፡ ገና / ፋሲካ / ኢድ አልፈጥር"
              className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/30" />
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1.5">የቀን መቁጠሪያ</label>
            <div className="grid grid-cols-2 gap-2 p-1 bg-gray-100 rounded-xl">
              <button type="button" onClick={() => setHolidayCalendarType('ethiopian')}
                className={cn('py-2 rounded-lg text-xs font-bold transition-all',
                  holidayCalendarType === 'ethiopian' ? 'bg-white shadow-sm text-indigo-700' : 'text-gray-600')}>
                የኢትዮጵያ (Ethiopian)
              </button>
              <button type="button" onClick={() => setHolidayCalendarType('gregorian')}
                className={cn('py-2 rounded-lg text-xs font-bold transition-all',
                  holidayCalendarType === 'gregorian' ? 'bg-white shadow-sm text-indigo-700' : 'text-gray-600')}>
                የግሪጎሪያን (Gregorian)
              </button>
            </div>
          </div>

          {holidayCalendarType === 'ethiopian' ? (
            <div>
              <EthiopianDatePicker
                label="ቀን (በኢትዮጵያ ቀን መቁጠሪያ)"
                value={parseLocalYMD(holidayDateYMD).toISOString()}
                onChange={(iso) => setHolidayDateYMD(formatLocalYMD(new Date(iso)))}
              />
              <p className="text-[11px] text-gray-500 mt-1">Gregorian: <span className="font-semibold text-gray-700">{holidayDateYMD}</span></p>
            </div>
          ) : (
            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">ቀን (Gregorian Date)</label>
              <input type="date" required value={holidayDateYMD} onChange={(e) => e.target.value && setHolidayDateYMD(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-gray-200 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/30" />
              <p className="text-[11px] text-gray-500 mt-1">Ethiopian: <span className="font-semibold text-gray-700">{formatEC(parseLocalYMD(holidayDateYMD))}</span></p>
            </div>
          )}

          <button type="submit" disabled={holidaySaving}
            className="w-full py-3 text-white font-bold rounded-xl shadow-md text-sm flex items-center justify-center gap-2 hover:brightness-110 transition-all disabled:opacity-50 cursor-pointer"
            style={{ backgroundColor: COLORS.primary }}>
            <Plus className="w-4 h-4" />
            {holidaySaving ? 'በመመዝገብ ላይ...' : 'በዓሉን መዝግብ'}
          </button>
        </form>
      </div>

      {/* Holiday List */}
      <div className="bg-white rounded-2xl border border-indigo-100 shadow-sm overflow-hidden">
        <div className="p-4 border-b border-indigo-50">
          <span className="font-bold text-sm text-gray-800">የተመዘገቡ በዓላት ({holidays.length})</span>
        </div>
        {holidays.length === 0 ? (
          <div className="p-6 text-center text-xs text-gray-400">
            እስካሁን ተጨማሪ በዓል አልተመዘገበም። (ቅዳሜ/እሁድ እና ቋሚ ብሔራዊ በዓላት በራስ-ሰር ተካተዋል)
          </div>
        ) : (
          <div className="divide-y divide-gray-50">
            {holidays.map((h) => {
              const dateObj = parseLocalYMD(h.holiday_date);
              return (
                <div key={h.id || h.holiday_date} className="p-4 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-sm text-gray-900 break-words">{h.name}</span>
                      <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full" style={{ backgroundColor: `${COLORS.primaryLight}`, color: COLORS.primary }}>
                        {h.calendar_type === 'gregorian' ? 'GC' : 'EC'}
                      </span>
                    </div>
                    <div className="text-xs text-gray-500 mt-1 flex flex-wrap items-center gap-x-2">
                      <span className="font-semibold" style={{ color: COLORS.primary }}>{formatEC(dateObj)} (EC)</span>
                      <span>&bull;</span>
                      <span>{h.holiday_date.slice(0, 10)} (GC)</span>
                    </div>
                  </div>
                  <button type="button" onClick={() => handleDeleteHoliday(h.id)}
                    className="p-2 rounded-xl text-red-500 hover:bg-red-50 transition-colors shrink-0 cursor-pointer">
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );

  // ── Main render ──────────────────────────────────────────────────────────
  return (
    <div data-portal="admin" className="flex min-h-[calc(100vh-4rem)]">
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex w-56 bg-white border-r flex-col shrink-0" style={{ borderColor: COLORS.border }}>
        <div className="p-4 border-b" style={{ borderColor: COLORS.border }}>
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl flex items-center justify-center text-white text-sm font-bold" style={{ backgroundColor: COLORS.primary }}>
              <Shield className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-sm font-bold text-gray-900">አስተዳዳሪ ፖርታል</h1>
              <p className="text-[10px] text-gray-500">System Admin</p>
            </div>
          </div>
        </div>
        <nav className="flex-1 p-3 space-y-1">
          {navItems.map(renderNavItem)}
        </nav>
        <div className="p-3 border-t" style={{ borderColor: COLORS.border }}>
          <div className="flex items-center gap-2.5 px-3 py-2">
            <div className="w-8 h-8 rounded-full flex items-center justify-center text-white text-xs font-bold" style={{ backgroundColor: COLORS.primary }}>
              {currentUser.name.split(' ').map(n => n[0]).join('').slice(0, 2)}
            </div>
            <div className="min-w-0">
              <p className="text-xs font-bold text-gray-900 truncate">{currentUser.name.split(' ')[0]}</p>
              <p className="text-[10px] text-gray-500">አስተዳዳሪ</p>
            </div>
          </div>
        </div>
      </aside>

      {/* Mobile Header */}
      <div className="md:hidden fixed top-0 left-0 right-0 z-40 bg-white border-b px-4 py-3 flex items-center justify-between" style={{ borderColor: COLORS.border }}>
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg flex items-center justify-center text-white text-xs font-bold" style={{ backgroundColor: COLORS.primary }}>
            <Shield className="w-4 h-4" />
          </div>
          <span className="font-bold text-sm text-gray-900">አስተዳዳሪ</span>
        </div>
        <button onClick={() => setSidebarOpen(!sidebarOpen)} className="p-2 rounded-lg hover:bg-gray-100">
          {sidebarOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      {/* Mobile Sidebar Overlay */}
      {sidebarOpen && (
        <div className="md:hidden fixed inset-0 z-30 bg-black/50" onClick={() => setSidebarOpen(false)}>
          <div className="absolute left-0 top-0 bottom-0 w-64 bg-white p-4 space-y-1" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-4">
              <span className="font-bold text-sm">ምርጫዎች</span>
              <button onClick={() => setSidebarOpen(false)}><X className="w-5 h-5" /></button>
            </div>
            {navItems.map(renderNavItem)}
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1 md:ml-0 pt-14 md:pt-0 p-4 md:p-6 max-w-5xl">
        {loading ? (
          <div className="text-center py-20 text-gray-400">መረጃዎችን በማምጣት ላይ...</div>
        ) : (
          <>
            {view === 'overview' && renderOverview()}
            {view === 'patients' && renderPatientsView()}
            {view === 'clinicians' && renderCliniciansView()}
            {view === 'holidays' && renderHolidaysView()}
          </>
        )}
      </main>

      {/* Add Clinician Modal */}
      {typeof document !== 'undefined' && createPortal(
        <AnimatePresence>
          {showAddClinicianModal && (
            <div className="fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-sm">
              <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="bg-white rounded-3xl shadow-2xl max-w-md w-full max-h-[90dvh] overflow-hidden flex flex-col"
              >
                <div className="px-5 py-4 border-b border-indigo-100 flex items-center justify-between shrink-0">
                  <h3 className="font-bold text-sm flex items-center gap-2" style={{ color: COLORS.primaryDark }}>
                    <Stethoscope className="w-5 h-5" />
                    አዲስ የጤና ባለሙያ መዝግብ
                  </h3>
                  <button type="button" onClick={() => setShowAddClinicianModal(false)} className="p-1.5 rounded-lg hover:bg-gray-100">
                    <X className="w-5 h-5 text-gray-500" />
                  </button>
                </div>
                <div className="p-5 sm:p-6 overflow-y-auto space-y-4">
                  {formError && <div className="p-3 bg-red-50 text-red-600 rounded-xl text-xs">{formError}</div>}
                  {formSuccess && <div className="p-3 bg-emerald-50 text-emerald-700 rounded-xl text-xs">{formSuccess}</div>}

                  <form onSubmit={handleCreateClinician} className="space-y-3">
                    <div>
                      <label className="block text-xs font-semibold text-gray-700 mb-1">ሙሉ ስም *</label>
                      <input type="text" required value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="ለምሳሌ፡ ዶ/ር ቴዎድሮስ"
                        className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/30" />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-gray-700 mb-1">ስልክ ቁጥር *</label>
                      <input type="tel" required value={newPhone} onChange={(e) => setNewPhone(e.target.value)} placeholder="09..."
                        className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/30" />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-gray-700 mb-1">የይለፍ ቃል *</label>
                      <input type="password" required value={newPassword} onChange={(e) => setNewPassword(e.target.value)} placeholder="••••••••"
                        className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/30" />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-gray-700 mb-1">የሙያ ዘርፍ</label>
                      <input type="text" value={newSpecialty} onChange={(e) => setNewSpecialty(e.target.value)}
                        className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/30" />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-gray-700 mb-1">የጤና ተቋም</label>
                      <input type="text" value={newFacility} onChange={(e) => setNewFacility(e.target.value)}
                        className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/30" />
                    </div>
                    <button type="submit" className="w-full py-3 text-white font-bold rounded-xl shadow-md text-sm cursor-pointer hover:brightness-110 transition-all mt-2"
                      style={{ backgroundColor: COLORS.primary }}>
                      ባለሙያውን ፍጠር
                    </button>
                  </form>
                </div>
              </motion.div>
            </div>
          )}
        </AnimatePresence>,
        document.body
      )}
    </div>
  );
};
