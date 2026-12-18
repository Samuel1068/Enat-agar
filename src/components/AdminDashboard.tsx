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
  Building2, 
  Activity, 
  FileText,
  Clock,
  CheckCircle2,
  Lock,
  Trash2,
  Plus,
  X
} from 'lucide-react';
import { api } from '../api';
import { User, AdminStats, CustomHoliday } from '../types';
import { formatEC, formatLocalYMD, parseLocalYMD, setCustomHolidays } from '../lib/ethiopian-calendar';
import { EthiopianDatePicker } from './EthiopianDatePicker';

interface AdminDashboardProps {
  currentUser: User;
}

export const AdminDashboard: React.FC<AdminDashboardProps> = ({ currentUser }) => {
  const [activeTab, setActiveTab] = useState<'overview' | 'patients' | 'clinicians' | 'holidays'>('overview');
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
  const [formSuccess, setFormSuccess] = useState<string | null>(null);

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
      setHolidayError('እባክዎ የበዓሉን ስም ያስገቡ (Holiday name is required)');
      return;
    }

    setHolidaySaving(true);
    try {
      await api.createHoliday({
        name: holidayName.trim(),
        holiday_date: holidayDateYMD,
        calendar_type: holidayCalendarType
      });
      const res = await api.getHolidays();
      const updated = res.holidays || [];
      setHolidays(updated);
      setCustomHolidays(updated);
      setHolidayName('');
      setHolidaySuccess('በዓሉ በተሳካ ሁኔታ ተመዝግቧል (Holiday saved)');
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
      setNewPhone('');
      setNewName('');
      setNewPassword('');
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

  return (
    <div className="space-y-6">
      {/* Admin Top Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-primary text-white p-5 sm:p-6 rounded-3xl shadow-xl relative overflow-hidden">
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-indigo-300 text-xs font-semibold uppercase tracking-wider mb-1">
              <Shield className="w-4 h-4 shrink-0" />
              <span className="leading-snug">ዋና አስተዳዳሪ ፖርታል (System Administration)</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-bold break-words">{currentUser.name}</h2>
            <p className="text-xs text-indigo-200 mt-0.5 leading-relaxed">
              ሁሉንም ታካሚዎች፣ ባለሙያዎች እና የቀጠሮ መረጃዎችን መቆጣጠሪያ
            </p>
          </div>

          <button
            onClick={() => { setShowAddClinicianModal(true); setFormError(null); setFormSuccess(null); }}
            className="w-full sm:w-auto self-start md:self-auto bg-primary hover:bg-primary/90 text-white px-4 sm:px-5 py-2.5 rounded-2xl font-bold shadow-md flex items-center justify-center gap-2 transition-all cursor-pointer text-sm shrink-0"
          >
            <UserPlus className="w-4 h-4 shrink-0" />
            <span>አዲስ ባለሙያ መዝግብ (Add Clinician)</span>
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-1 bg-white p-1.5 rounded-2xl border border-gray-100 shadow-sm">
        <button
          onClick={() => setActiveTab('overview')}
          className={`py-2 px-1.5 sm:px-3 text-[11px] sm:text-xs font-bold rounded-xl transition-all flex items-center justify-center gap-1.5 text-center leading-tight ${
            activeTab === 'overview' ? 'bg-primary text-white shadow-sm' : 'text-gray-600 hover:text-gray-900'
          }`}
        >
          <Activity className="w-4 h-4 shrink-0" />
          <span>አጠቃላይ እይታ</span>
        </button>
        <button
          onClick={() => setActiveTab('patients')}
          className={`py-2 px-1.5 sm:px-3 text-[11px] sm:text-xs font-bold rounded-xl transition-all flex items-center justify-center gap-1.5 text-center leading-tight ${
            activeTab === 'patients' ? 'bg-primary text-white shadow-sm' : 'text-gray-600 hover:text-gray-900'
          }`}
        >
          <Users className="w-4 h-4 shrink-0" />
          <span>ታካሚዎች ({patients.length})</span>
        </button>
        <button
          onClick={() => setActiveTab('clinicians')}
          className={`py-2 px-1.5 sm:px-3 text-[11px] sm:text-xs font-bold rounded-xl transition-all flex items-center justify-center gap-1.5 text-center leading-tight ${
            activeTab === 'clinicians' ? 'bg-primary text-white shadow-sm' : 'text-gray-600 hover:text-gray-900'
          }`}
        >
          <Stethoscope className="w-4 h-4 shrink-0" />
          <span>ባለሙያዎች ({clinicians.length})</span>
        </button>
        <button
          onClick={() => setActiveTab('holidays')}
          className={`py-2 px-1.5 sm:px-3 text-[11px] sm:text-xs font-bold rounded-xl transition-all flex items-center justify-center gap-1.5 text-center leading-tight ${
            activeTab === 'holidays' ? 'bg-primary text-white shadow-sm' : 'text-gray-600 hover:text-gray-900'
          }`}
        >
          <Calendar className="w-4 h-4 shrink-0" />
          <span>በዓላት ({holidays.length})</span>
        </button>
      </div>

      {/* Overview Tab Content */}
      {activeTab === 'overview' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <div className="bg-white p-4 rounded-2xl border border-gray-100 shadow-sm">
              <div className="flex items-center justify-between text-gray-500 text-xs font-medium mb-2 gap-1">
                <span>ጠቅላላ ታካሚዎች</span>
                <Users className="w-4 h-4 text-primary shrink-0" />
              </div>
              <div className="text-3xl font-extrabold text-gray-900">{stats?.totalPatients ?? patients.length}</div>
              <div className="text-[11px] text-gray-400 mt-1">በሲስተሙ የተመዘገቡ እናቶች</div>
            </div>

            <div className="bg-white p-4 rounded-2xl border border-gray-100 shadow-sm">
              <div className="flex items-center justify-between text-gray-500 text-xs font-medium mb-2 gap-1">
                <span>የጤና ባለሙያዎች</span>
                <Stethoscope className="w-4 h-4 text-emerald-600 shrink-0" />
              </div>
              <div className="text-3xl font-extrabold text-gray-900">{stats?.totalClinicians ?? clinicians.length}</div>
              <div className="text-[11px] text-gray-400 mt-1">አዋላጆችና ዶክተሮች</div>
            </div>

            <div className="bg-white p-4 rounded-2xl border border-gray-100 shadow-sm">
              <div className="flex items-center justify-between text-gray-500 text-xs font-medium mb-2 gap-1">
                <span>ያመለጡ ቀጠሮዎች</span>
                <AlertTriangle className="w-4 h-4 text-red-500 shrink-0" />
              </div>
              <div className="text-3xl font-extrabold text-red-600">{stats?.missedAppointments ?? 0}</div>
              <div className="text-[11px] text-red-400 mt-1">ልዩ ክትትል የሚሹ</div>
            </div>

            <div className="bg-white p-4 rounded-2xl border border-gray-100 shadow-sm">
              <div className="flex items-center justify-between text-gray-500 text-xs font-medium mb-2 gap-1">
                <span>ቀጣይ ቀጠሮዎች</span>
                <Calendar className="w-4 h-4 text-indigo-600 shrink-0" />
              </div>
              <div className="text-3xl font-extrabold text-gray-900">{stats?.scheduledAppointments ?? 0}</div>
              <div className="text-[11px] text-gray-400 mt-1">የታቀዱ የANC ቀጠሮዎች</div>
            </div>
          </div>

          {/* Quick Summary Section */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="bg-white p-5 rounded-2xl border border-gray-100 shadow-sm space-y-3">
              <h4 className="font-bold text-gray-800 text-sm flex items-center gap-2">
                <Users className="w-4 h-4 text-primary shrink-0" />
                በቅርብ የተመዘገቡ ታካሚዎች
              </h4>
              <div className="divide-y divide-gray-100 text-xs">
                {patients.slice(0, 4).map((p) => (
                  <div key={p.id} className="py-2.5 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <span className="font-bold text-gray-900 truncate block sm:inline">{p.name}</span>
                      <span className="text-gray-500 sm:ml-2 block sm:inline">{p.phone}</span>
                    </div>
                    <span className="text-primary font-bold shrink-0">{p.ga_weeks || 0} ሳምንት</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-white p-5 rounded-2xl border border-gray-100 shadow-sm space-y-3">
              <h4 className="font-bold text-gray-800 text-sm flex items-center gap-2">
                <Stethoscope className="w-4 h-4 text-emerald-600 shrink-0" />
                ባለሙያዎች እና የታካሚ ብዛት
              </h4>
              <div className="divide-y divide-gray-100 text-xs">
                {clinicians.slice(0, 4).map((c) => (
                  <div key={c.id} className="py-2.5 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <span className="font-bold text-gray-900 truncate block">{c.name}</span>
                      <span className="text-gray-500 block text-[11px] truncate">{c.facility_name}</span>
                    </div>
                    <span className="bg-emerald-50 text-emerald-800 font-bold px-2.5 py-1 rounded-lg shrink-0">
                      {c.patient_count || 0} ታካሚዎች
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Holidays Tab Content */}
      {activeTab === 'holidays' && (
        <div className="space-y-4">
          <div className="bg-white p-5 rounded-2xl border border-gray-100 shadow-sm space-y-4">
            <div>
              <h4 className="font-bold text-sm text-gray-900 flex items-center gap-2">
                <Calendar className="w-4 h-4 text-primary shrink-0" />
                <span>የበዓላት ቀን መመዝገቢያ (Add Holiday)</span>
              </h4>
              <p className="text-xs text-gray-500 mt-1">
                በበዓል ቀናት የሚውሉ የANC ቀጠሮዎች በራስ-ሰር ወደ ቀጣዩ የስራ ቀን ይሸጋገራሉ።
              </p>
            </div>

            {holidayError && (
              <div className="p-3 bg-red-50 text-red-600 rounded-xl text-xs">{holidayError}</div>
            )}
            {holidaySuccess && (
              <div className="p-3 bg-emerald-50 text-emerald-700 rounded-xl text-xs">{holidaySuccess}</div>
            )}

            <form onSubmit={handleSaveHoliday} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  የበዓሉ ስም (Holiday Name) *
                </label>
                <input
                  type="text"
                  required
                  value={holidayName}
                  onChange={(e) => setHolidayName(e.target.value)}
                  placeholder="ለምሳሌ፡ ገና / ፋሲካ / ኢድ አልፈጥር"
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-primary/30"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                  የቀን መቁጠሪያ ምርጫ (Calendar Type)
                </label>
                <div className="grid grid-cols-2 gap-2 p-1 bg-gray-100 rounded-xl">
                  <button
                    type="button"
                    onClick={() => setHolidayCalendarType('ethiopian')}
                    className={`py-2 px-2 rounded-lg text-xs font-bold transition-all ${
                      holidayCalendarType === 'ethiopian'
                        ? 'bg-white text-primary shadow-sm'
                        : 'text-gray-600 hover:text-gray-900'
                    }`}
                  >
                    የኢትዮጵያ (Ethiopian)
                  </button>
                  <button
                    type="button"
                    onClick={() => setHolidayCalendarType('gregorian')}
                    className={`py-2 px-2 rounded-lg text-xs font-bold transition-all ${
                      holidayCalendarType === 'gregorian'
                        ? 'bg-white text-primary shadow-sm'
                        : 'text-gray-600 hover:text-gray-900'
                    }`}
                  >
                    የግሪጎሪያን (Gregorian)
                  </button>
                </div>
              </div>

              {holidayCalendarType === 'ethiopian' ? (
                <div className="space-y-1.5">
                  <EthiopianDatePicker
                    label="ቀን (በኢትዮጵያ ቀን መቁጠሪያ)"
                    value={parseLocalYMD(holidayDateYMD).toISOString()}
                    onChange={(iso) => setHolidayDateYMD(formatLocalYMD(new Date(iso)))}
                  />
                  <p className="text-[11px] text-gray-500">
                    Gregorian: <span className="font-semibold text-gray-700">{holidayDateYMD}</span>
                  </p>
                </div>
              ) : (
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-gray-700">
                    ቀን (Gregorian Date)
                  </label>
                  <input
                    type="date"
                    required
                    value={holidayDateYMD}
                    onChange={(e) => e.target.value && setHolidayDateYMD(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-gray-200 bg-white focus:outline-none focus:ring-2 focus:ring-primary/30"
                  />
                  <p className="text-[11px] text-gray-500">
                    Ethiopian: <span className="font-semibold text-gray-700">{formatEC(parseLocalYMD(holidayDateYMD))}</span>
                  </p>
                </div>
              )}

              <button
                type="submit"
                disabled={holidaySaving}
                className="w-full py-3 bg-primary hover:bg-primary/90 text-white font-bold rounded-xl shadow-md transition-all text-sm flex items-center justify-center gap-2 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>{holidaySaving ? 'በመመዝገብ ላይ...' : 'በዓሉን መዝግብ (Save Holiday)'}</span>
              </button>
            </form>
          </div>

          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
            <div className="p-4 border-b border-gray-100 flex items-center justify-between gap-2">
              <span className="font-bold text-sm text-gray-800">
                በአስተዳዳሪ የተመዘገቡ በዓላት ({holidays.length})
              </span>
              <span className="text-[11px] text-gray-400">EC & GC</span>
            </div>

            {holidays.length === 0 ? (
              <div className="p-6 text-center text-xs text-gray-400">
                እስካሁን ተጨማሪ በዓል አልተመዘገበም። (ቅዳሜ/እሁድ እና ቋሚ ብሔራዊ በዓላት በራስ-ሰር ተካተዋል)
              </div>
            ) : (
              <div className="divide-y divide-gray-100">
                {holidays.map((h) => {
                  const dateObj = parseLocalYMD(h.holiday_date);
                  return (
                    <div key={h.id || h.holiday_date} className="p-4 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-bold text-sm text-gray-900 break-words">{h.name}</span>
                          <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-primary/10 text-primary">
                            {h.calendar_type === 'gregorian' ? 'GC' : 'EC'}
                          </span>
                        </div>
                        <div className="text-xs text-gray-500 mt-1 flex flex-wrap items-center gap-x-2">
                          <span className="font-semibold text-primary">{formatEC(dateObj)} (EC)</span>
                          <span>•</span>
                          <span>{h.holiday_date.slice(0, 10)} (GC)</span>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeleteHoliday(h.id)}
                        title="አጥፋ"
                        className="p-2 rounded-xl text-red-500 hover:bg-red-50 transition-colors shrink-0 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Patients Tab Content */}
      {activeTab === 'patients' && (
        <div className="space-y-4">
          <div className="bg-white p-3 rounded-2xl border border-gray-100 shadow-sm">
            <div className="relative">
              <Search className="w-4 h-4 absolute left-3.5 top-3 text-gray-400" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="ሁሉንም ታካሚዎች በስም፣ በስልክ ወይም በመለያ ቁጥር ፈልግ..."
                className="w-full pl-10 pr-4 py-2 text-sm rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-primary/30"
              />
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
            <div className="p-4 border-b border-gray-100 font-bold text-sm text-gray-800">
              የታካሚዎች ዝርዝር ማውጫ ({filteredPatients.length})
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs min-w-[600px]">
                <thead className="bg-gray-50 text-gray-600 font-semibold uppercase tracking-wider text-[10px]">
                  <tr>
                    <th className="p-3.5 whitespace-nowrap">የታካሚ ስም</th>
                    <th className="p-3.5 whitespace-nowrap">ስልክ ቁጥር</th>
                    <th className="p-3.5 whitespace-nowrap">እድሜ</th>
                    <th className="p-3.5 whitespace-nowrap">የእርግዝና ሳምንት</th>
                    <th className="p-3.5 whitespace-nowrap">የተመደበለት ባለሙያ</th>
                    <th className="p-3.5 whitespace-nowrap">ልዩ ሁኔታ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {filteredPatients.map((p) => {
                    const clinicianNames = p.clinicians?.map((c: any) => c.name).join(', ') || 'አልተመደበም';
                    return (
                      <tr key={p.id} className="hover:bg-gray-50/70 transition-colors">
                        <td className="p-3.5 font-bold text-gray-900">{p.name}</td>
                        <td className="p-3.5 text-gray-600">{p.phone}</td>
                        <td className="p-3.5 text-gray-600">{p.age ? `${p.age} ዓመት` : '-'}</td>
                        <td className="p-3.5 font-bold text-primary">{p.ga_weeks || 0} ሳምንት</td>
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
                              {p.risk_notes}
                            </span>
                          ) : (
                            <span className="text-gray-400">መደበኛ</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Holidays Tab Content */}
      {activeTab === 'holidays' && (
        <div className="space-y-4">
          <div className="bg-white p-5 rounded-2xl border border-gray-100 shadow-sm space-y-4">
            <div>
              <h4 className="font-bold text-sm text-gray-900 flex items-center gap-2">
                <Calendar className="w-4 h-4 text-primary shrink-0" />
                <span>የበዓላት ቀን መመዝገቢያ (Add Holiday)</span>
              </h4>
              <p className="text-xs text-gray-500 mt-1">
                በበዓል ቀናት የሚውሉ የANC ቀጠሮዎች በራስ-ሰር ወደ ቀጣዩ የስራ ቀን ይሸጋገራሉ።
              </p>
            </div>

            {holidayError && (
              <div className="p-3 bg-red-50 text-red-600 rounded-xl text-xs">{holidayError}</div>
            )}
            {holidaySuccess && (
              <div className="p-3 bg-emerald-50 text-emerald-700 rounded-xl text-xs">{holidaySuccess}</div>
            )}

            <form onSubmit={handleSaveHoliday} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  የበዓሉ ስም (Holiday Name) *
                </label>
                <input
                  type="text"
                  required
                  value={holidayName}
                  onChange={(e) => setHolidayName(e.target.value)}
                  placeholder="ለምሳሌ፡ ገና / ፋሲካ / ኢድ አልፈጥር"
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-primary/30"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                  የቀን መቁጠሪያ ምርጫ (Calendar Type)
                </label>
                <div className="grid grid-cols-2 gap-2 p-1 bg-gray-100 rounded-xl">
                  <button
                    type="button"
                    onClick={() => setHolidayCalendarType('ethiopian')}
                    className={`py-2 px-2 rounded-lg text-xs font-bold transition-all ${
                      holidayCalendarType === 'ethiopian'
                        ? 'bg-white text-primary shadow-sm'
                        : 'text-gray-600 hover:text-gray-900'
                    }`}
                  >
                    የኢትዮጵያ (Ethiopian)
                  </button>
                  <button
                    type="button"
                    onClick={() => setHolidayCalendarType('gregorian')}
                    className={`py-2 px-2 rounded-lg text-xs font-bold transition-all ${
                      holidayCalendarType === 'gregorian'
                        ? 'bg-white text-primary shadow-sm'
                        : 'text-gray-600 hover:text-gray-900'
                    }`}
                  >
                    የግሪጎሪያን (Gregorian)
                  </button>
                </div>
              </div>

              {holidayCalendarType === 'ethiopian' ? (
                <div className="space-y-1.5">
                  <EthiopianDatePicker
                    label="ቀን (በኢትዮጵያ ቀን መቁጠሪያ)"
                    value={parseLocalYMD(holidayDateYMD).toISOString()}
                    onChange={(iso) => setHolidayDateYMD(formatLocalYMD(new Date(iso)))}
                  />
                  <p className="text-[11px] text-gray-500">
                    Gregorian: <span className="font-semibold text-gray-700">{holidayDateYMD}</span>
                  </p>
                </div>
              ) : (
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-gray-700">
                    ቀን (Gregorian Date)
                  </label>
                  <input
                    type="date"
                    required
                    value={holidayDateYMD}
                    onChange={(e) => e.target.value && setHolidayDateYMD(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-gray-200 bg-white focus:outline-none focus:ring-2 focus:ring-primary/30"
                  />
                  <p className="text-[11px] text-gray-500">
                    Ethiopian: <span className="font-semibold text-gray-700">{formatEC(parseLocalYMD(holidayDateYMD))}</span>
                  </p>
                </div>
              )}

              <button
                type="submit"
                disabled={holidaySaving}
                className="w-full py-3 bg-primary hover:bg-primary/90 text-white font-bold rounded-xl shadow-md transition-all text-sm flex items-center justify-center gap-2 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>{holidaySaving ? 'በመመዝገብ ላይ...' : 'በዓሉን መዝግብ (Save Holiday)'}</span>
              </button>
            </form>
          </div>

          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
            <div className="p-4 border-b border-gray-100 flex items-center justify-between gap-2">
              <span className="font-bold text-sm text-gray-800">
                በአስተዳዳሪ የተመዘገቡ በዓላት ({holidays.length})
              </span>
              <span className="text-[11px] text-gray-400">EC & GC</span>
            </div>

            {holidays.length === 0 ? (
              <div className="p-6 text-center text-xs text-gray-400">
                እስካሁን ተጨማሪ በዓል አልተመዘገበም። (ቅዳሜ/እሁድ እና ቋሚ ብሔራዊ በዓላት በራስ-ሰር ተካተዋል)
              </div>
            ) : (
              <div className="divide-y divide-gray-100">
                {holidays.map((h) => {
                  const dateObj = parseLocalYMD(h.holiday_date);
                  return (
                    <div key={h.id || h.holiday_date} className="p-4 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-bold text-sm text-gray-900 break-words">{h.name}</span>
                          <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-primary/10 text-primary">
                            {h.calendar_type === 'gregorian' ? 'GC' : 'EC'}
                          </span>
                        </div>
                        <div className="text-xs text-gray-500 mt-1 flex flex-wrap items-center gap-x-2">
                          <span className="font-semibold text-primary">{formatEC(dateObj)} (EC)</span>
                          <span>•</span>
                          <span>{h.holiday_date.slice(0, 10)} (GC)</span>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeleteHoliday(h.id)}
                        title="አጥፋ"
                        className="p-2 rounded-xl text-red-500 hover:bg-red-50 transition-colors shrink-0 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Clinicians Tab Content */}
      {activeTab === 'clinicians' && (
        <div className="space-y-4">
          <div className="bg-white p-3 rounded-2xl border border-gray-100 shadow-sm">
            <div className="relative">
              <Search className="w-4 h-4 absolute left-3.5 top-3 text-gray-400" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="ባለሙያዎችን በስም ወይም በሆስፒታል ፈልግ..."
                className="w-full pl-10 pr-4 py-2 text-sm rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-primary/30"
              />
            </div>
          </div>

          <div className="space-y-3">
            {filteredClinicians.map((clinician) => {
              const isExpanded = expandedClinicianId === clinician.id;
              const clinicianPatients: any[] = clinician.patients || [];

              return (
                <div key={clinician.id} className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
                  <div 
                    onClick={() => setExpandedClinicianId(isExpanded ? null : clinician.id)}
                    className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 cursor-pointer hover:bg-gray-50 transition-colors"
                  >
                    <div className="flex items-start sm:items-center gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-800 flex items-center justify-center font-bold shrink-0">
                        <Stethoscope className="w-5 h-5 text-emerald-600" />
                      </div>
                      <div className="min-w-0">
                        <h4 className="font-bold text-gray-900 text-sm break-words">{clinician.name}</h4>
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-gray-500 mt-0.5">
                          <span>{clinician.specialty}</span> &bull; 
                          <span>{clinician.facility_name}</span> &bull; 
                          <span className="font-mono">{clinician.phone}</span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0 pl-13 sm:pl-0">
                      <span className="bg-emerald-50 text-emerald-800 text-xs font-bold px-3 py-1 rounded-full border border-emerald-100">
                        {clinicianPatients.length} ታካሚዎች
                      </span>
                      {isExpanded ? (
                        <ChevronDown className="w-4 h-4 text-gray-400" />
                      ) : (
                        <ChevronRight className="w-4 h-4 text-gray-400" />
                      )}
                    </div>
                  </div>

                  {/* Expandable Patient Roster Under This Clinician */}
                  {isExpanded && (
                    <div className="p-4 bg-gray-50 border-t border-gray-100 space-y-2">
                      <div className="text-xs font-bold text-gray-700 uppercase tracking-wider">
                        የባለሙያው የክትትል ዝርዝር ታካሚዎች ({clinicianPatients.length}):
                      </div>
                      {clinicianPatients.length === 0 ? (
                        <div className="text-xs text-gray-400 italic py-2">
                          ለዚህ ባለሙያ እስካሁን የተመደበ ታካሚ የለም።
                        </div>
                      ) : (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                          {clinicianPatients.map((pat: any) => (
                            <div key={pat.id} className="p-2.5 bg-white rounded-xl border border-gray-200 text-xs flex items-center justify-between">
                              <div>
                                <span className="font-bold text-gray-900">{pat.name}</span>
                                <span className="text-gray-500 block text-[11px]">{pat.phone}</span>
                              </div>
                              <span className="text-emerald-700 font-bold text-[11px]">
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
        </div>
      )}

      {/* Holidays Tab Content */}
      {activeTab === 'holidays' && (
        <div className="space-y-4">
          <div className="bg-white p-5 rounded-2xl border border-gray-100 shadow-sm space-y-4">
            <div>
              <h4 className="font-bold text-sm text-gray-900 flex items-center gap-2">
                <Calendar className="w-4 h-4 text-primary shrink-0" />
                <span>የበዓላት ቀን መመዝገቢያ (Add Holiday)</span>
              </h4>
              <p className="text-xs text-gray-500 mt-1">
                በበዓል ቀናት የሚውሉ የANC ቀጠሮዎች በራስ-ሰር ወደ ቀጣዩ የስራ ቀን ይሸጋገራሉ።
              </p>
            </div>

            {holidayError && (
              <div className="p-3 bg-red-50 text-red-600 rounded-xl text-xs">{holidayError}</div>
            )}
            {holidaySuccess && (
              <div className="p-3 bg-emerald-50 text-emerald-700 rounded-xl text-xs">{holidaySuccess}</div>
            )}

            <form onSubmit={handleSaveHoliday} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  የበዓሉ ስም (Holiday Name) *
                </label>
                <input
                  type="text"
                  required
                  value={holidayName}
                  onChange={(e) => setHolidayName(e.target.value)}
                  placeholder="ለምሳሌ፡ ገና / ፋሲካ / ኢድ አልፈጥር"
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-primary/30"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                  የቀን መቁጠሪያ ምርጫ (Calendar Type)
                </label>
                <div className="grid grid-cols-2 gap-2 p-1 bg-gray-100 rounded-xl">
                  <button
                    type="button"
                    onClick={() => setHolidayCalendarType('ethiopian')}
                    className={`py-2 px-2 rounded-lg text-xs font-bold transition-all ${
                      holidayCalendarType === 'ethiopian'
                        ? 'bg-white text-primary shadow-sm'
                        : 'text-gray-600 hover:text-gray-900'
                    }`}
                  >
                    የኢትዮጵያ (Ethiopian)
                  </button>
                  <button
                    type="button"
                    onClick={() => setHolidayCalendarType('gregorian')}
                    className={`py-2 px-2 rounded-lg text-xs font-bold transition-all ${
                      holidayCalendarType === 'gregorian'
                        ? 'bg-white text-primary shadow-sm'
                        : 'text-gray-600 hover:text-gray-900'
                    }`}
                  >
                    የግሪጎሪያን (Gregorian)
                  </button>
                </div>
              </div>

              {holidayCalendarType === 'ethiopian' ? (
                <div className="space-y-1.5">
                  <EthiopianDatePicker
                    label="ቀን (በኢትዮጵያ ቀን መቁጠሪያ)"
                    value={parseLocalYMD(holidayDateYMD).toISOString()}
                    onChange={(iso) => setHolidayDateYMD(formatLocalYMD(new Date(iso)))}
                  />
                  <p className="text-[11px] text-gray-500">
                    Gregorian: <span className="font-semibold text-gray-700">{holidayDateYMD}</span>
                  </p>
                </div>
              ) : (
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-gray-700">
                    ቀን (Gregorian Date)
                  </label>
                  <input
                    type="date"
                    required
                    value={holidayDateYMD}
                    onChange={(e) => e.target.value && setHolidayDateYMD(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-gray-200 bg-white focus:outline-none focus:ring-2 focus:ring-primary/30"
                  />
                  <p className="text-[11px] text-gray-500">
                    Ethiopian: <span className="font-semibold text-gray-700">{formatEC(parseLocalYMD(holidayDateYMD))}</span>
                  </p>
                </div>
              )}

              <button
                type="submit"
                disabled={holidaySaving}
                className="w-full py-3 bg-primary hover:bg-primary/90 text-white font-bold rounded-xl shadow-md transition-all text-sm flex items-center justify-center gap-2 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>{holidaySaving ? 'በመመዝገብ ላይ...' : 'በዓሉን መዝግብ (Save Holiday)'}</span>
              </button>
            </form>
          </div>

          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
            <div className="p-4 border-b border-gray-100 flex items-center justify-between gap-2">
              <span className="font-bold text-sm text-gray-800">
                በአስተዳዳሪ የተመዘገቡ በዓላት ({holidays.length})
              </span>
              <span className="text-[11px] text-gray-400">EC & GC</span>
            </div>

            {holidays.length === 0 ? (
              <div className="p-6 text-center text-xs text-gray-400">
                እስካሁን ተጨማሪ በዓል አልተመዘገበም። (ቅዳሜ/እሁድ እና ቋሚ ብሔራዊ በዓላት በራስ-ሰር ተካተዋል)
              </div>
            ) : (
              <div className="divide-y divide-gray-100">
                {holidays.map((h) => {
                  const dateObj = parseLocalYMD(h.holiday_date);
                  return (
                    <div key={h.id || h.holiday_date} className="p-4 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-bold text-sm text-gray-900 break-words">{h.name}</span>
                          <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-primary/10 text-primary">
                            {h.calendar_type === 'gregorian' ? 'GC' : 'EC'}
                          </span>
                        </div>
                        <div className="text-xs text-gray-500 mt-1 flex flex-wrap items-center gap-x-2">
                          <span className="font-semibold text-primary">{formatEC(dateObj)} (EC)</span>
                          <span>•</span>
                          <span>{h.holiday_date.slice(0, 10)} (GC)</span>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeleteHoliday(h.id)}
                        title="አጥፋ"
                        className="p-2 rounded-xl text-red-500 hover:bg-red-50 transition-colors shrink-0 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Add Clinician Modal (Portaled to body so page headers/nav never overlap it) */}
      {typeof document !== 'undefined' && createPortal(
        <AnimatePresence>
          {showAddClinicianModal && (
            <div className="fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-sm">
              <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="bg-white rounded-3xl shadow-2xl max-w-md w-full max-h-[90dvh] overflow-hidden border border-gray-100 flex flex-col"
              >
                <div className="flex items-center justify-between px-5 sm:px-6 py-4 border-b border-gray-100 shrink-0 bg-white">
                  <h3 className="font-bold text-base text-gray-900 flex items-center gap-2">
                    <Stethoscope className="w-5 h-5 text-emerald-600 shrink-0" />
                    <span>አዲስ የጤና ባለሙያ መዝግብ</span>
                  </h3>
                  <button
                    type="button"
                    onClick={() => setShowAddClinicianModal(false)}
                    className="p-1.5 rounded-full hover:bg-gray-100 transition-colors"
                  >
                    <X className="w-5 h-5 text-gray-500" />
                  </button>
                </div>

                <div className="p-5 sm:p-6 overflow-y-auto space-y-4">
                  {formError && (
                    <div className="p-3 bg-red-50 text-red-600 rounded-xl text-xs">{formError}</div>
                  )}
                  {formSuccess && (
                    <div className="p-3 bg-emerald-50 text-emerald-700 rounded-xl text-xs">{formSuccess}</div>
                  )}

                  <form onSubmit={handleCreateClinician} className="space-y-3">
                    <div>
                      <label className="block text-xs font-semibold text-gray-700 mb-1">ሙሉ ስም (Full Name) *</label>
                      <input
                        type="text"
                        required
                        value={newName}
                        onChange={(e) => setNewName(e.target.value)}
                        placeholder="ለምሳሌ፡ ዶ/ር ቴዎድሮስ ካሳ"
                        className="w-full px-3 py-2 text-sm rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-gray-700 mb-1">ስልክ ቁጥር (Phone Number) *</label>
                      <input
                        type="tel"
                        required
                        value={newPhone}
                        onChange={(e) => setNewPhone(e.target.value)}
                        placeholder="09..."
                        className="w-full px-3 py-2 text-sm rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-gray-700 mb-1">የይለፍ ቃል (Password) *</label>
                      <input
                        type="password"
                        required
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        placeholder="••••••••"
                        className="w-full px-3 py-2 text-sm rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-gray-700 mb-1">የሙያ ዘርፍ (Specialty)</label>
                      <input
                        type="text"
                        value={newSpecialty}
                        onChange={(e) => setNewSpecialty(e.target.value)}
                        placeholder="Midwife Specialist / Obstetrician"
                        className="w-full px-3 py-2 text-sm rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-gray-700 mb-1">የጤና ተቋም (Health Facility)</label>
                      <input
                        type="text"
                        value={newFacility}
                        onChange={(e) => setNewFacility(e.target.value)}
                        placeholder="የሆስፒታል ወይም የጤና ጣቢያ ስም"
                        className="w-full px-3 py-2 text-sm rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
                      />
                    </div>

                    <button
                      type="submit"
                      className="w-full py-3 bg-emerald-700 hover:bg-emerald-800 text-white font-bold rounded-xl shadow-md transition-all text-sm cursor-pointer mt-2"
                    >
                      ባለሙያውን ፍጠር (Create Clinician Account)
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
