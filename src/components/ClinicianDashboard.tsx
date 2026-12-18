import React, { useState, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'motion/react';
import {
  Users,
  UserPlus,
  Search,
  Calendar,
  Bell,
  AlertTriangle,
  CheckCircle2,
  X,
  ChevronRight,
  ChevronDown,
  Phone,
  Edit3,
  Save,
  Send,
  ShieldAlert,
  Activity,
  FileText,
  Plus,
  Trash2,
  Stethoscope,
  Clock,
  ClipboardList,
  Building2,
  Menu,
} from 'lucide-react';
import { api } from '../api';
import { User, ClinicianPatientSummary, AppointmentRecord, ReminderRecord } from '../types';
import { EthiopianDatePicker } from './EthiopianDatePicker';
import { formatEC } from '../lib/ethiopian-calendar';
import { cn } from '../lib/utils';

// ── Theme constants ──────────────────────────────────────────────────────────
const COLORS = {
  primary: '#059669',
  primaryDark: '#047857',
  primaryLight: '#D1FAE5',
  accent: '#0D9488',
  bg: '#F0FDF4',
  card: '#FFFFFF',
  text: '#1E293B',
  muted: '#64748B',
  border: '#A7F3D0',
  danger: '#EF4444',
  warning: '#F59E0B',
  success: '#10B981',
};

// ── Type for sidebar nav ─────────────────────────────────────────────────────
type ClinicianView = 'patients' | 'appointments' | 'reminders' | 'schedule';

interface ClinicianDashboardProps {
  currentUser: User;
}

export const ClinicianDashboard: React.FC<ClinicianDashboardProps> = ({ currentUser }) => {
  const [view, setView] = useState<ClinicianView>('patients');
  const [patients, setPatients] = useState<ClinicianPatientSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');

  // Modals
  const [showAddModal, setShowAddModal] = useState(false);
  const [addMode, setAddMode] = useState<'credentials' | 'new'>('credentials');
  const [selectedPatientId, setSelectedPatientId] = useState<number | null>(null);
  const [patientDetails, setPatientDetails] = useState<{
    patient: any;
    appointments: AppointmentRecord[];
    reminders: ReminderRecord[];
  } | null>(null);
  const [loadingDetails, setLoadingDetails] = useState(false);

  // Forms state
  const [credPhone, setCredPhone] = useState('');
  const [credPassword, setCredPassword] = useState('');
  const [credNotes, setCredNotes] = useState('');
  const [addError, setAddError] = useState<string | null>(null);
  const [addSuccess, setAddSuccess] = useState<string | null>(null);

  // New patient registration form
  const [newName, setNewName] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newAge, setNewAge] = useState('');
  const [newIdNumber, setNewIdNumber] = useState('');
  const [newLnmp, setNewLnmp] = useState<string>(new Date().toISOString());
  const [newBloodType, setNewBloodType] = useState('O+');
  const [newRhFactor, setNewRhFactor] = useState('+');
  const [newRiskNotes, setNewRiskNotes] = useState('');

  // Reminder form
  const [reminderTitle, setReminderTitle] = useState('የቀጠሮ ማሳሰቢያ');
  const [reminderMessage, setReminderMessage] = useState('');
  const [sendingReminder, setSendingReminder] = useState(false);

  // Edit patient profile form
  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [editRiskNotes, setEditRiskNotes] = useState('');
  const [editBloodType, setEditBloodType] = useState('');
  const [editRhFactor, setEditRhFactor] = useState('');

  // Missed appointment modal
  const [missedApptModal, setMissedApptModal] = useState<{
    show: boolean;
    week: number;
    appointmentId?: number;
    description: string;
    appointmentDate: string;
  } | null>(null);
  const [missedReason, setMissedReason] = useState('');
  const [sidebarOpen, setSidebarOpen] = useState(false);

  // ── Loaders ──────────────────────────────────────────────────────────────
  const loadPatients = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.getClinicianPatients();
      setPatients(res.patients || []);
    } catch (err: any) {
      console.error('Failed to load patients', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadPatients();
  }, [loadPatients]);

  const handleOpenPatient = async (id: number) => {
    setSelectedPatientId(id);
    setLoadingDetails(true);
    setIsEditingProfile(false);
    setView('appointments');
    try {
      const data = await api.getPatientDetails(id);
      setPatientDetails(data);
      setEditRiskNotes(data.patient?.risk_notes || '');
      setEditBloodType(data.patient?.blood_type || '');
      setEditRhFactor(data.patient?.rh_factor || '');
    } catch (err: any) {
      console.error('Failed to get patient details', err);
    } finally {
      setLoadingDetails(false);
    }
  };

  const closePatientDetail = () => {
    setSelectedPatientId(null);
    setPatientDetails(null);
    setView('patients');
  };

  // ── Actions ──────────────────────────────────────────────────────────────
  const handleAddByCredentials = async (e: React.FormEvent) => {
    e.preventDefault();
    setAddError(null);
    setAddSuccess(null);
    try {
      const res = await api.addPatientByCredentials(credPhone, credPassword, credNotes);
      setAddSuccess(res.message);
      setCredPhone('');
      setCredPassword('');
      setCredNotes('');
      await loadPatients();
      setTimeout(() => setShowAddModal(false), 1500);
    } catch (err: any) {
      setAddError(err.message || 'ታካሚውን ማገናኘት አልተቻለም');
    }
  };

  const handleRegisterNewPatient = async (e: React.FormEvent) => {
    e.preventDefault();
    setAddError(null);
    setAddSuccess(null);
    try {
      const res = await api.registerNewPatient({
        name: newName,
        phone: newPhone,
        age: newAge,
        id_number: newIdNumber,
        lnmp: newLnmp,
        blood_type: newBloodType,
        rh_factor: newRhFactor,
        risk_notes: newRiskNotes
      });
      setAddSuccess('አዲስ ታካሚ በተሳካ ሁኔታ ተመዝግቧል');
      setNewName('');
      setNewPhone('');
      setNewAge('');
      setNewIdNumber('');
      setNewRiskNotes('');
      await loadPatients();
      setTimeout(() => setShowAddModal(false), 1500);
    } catch (err: any) {
      setAddError(err.message || 'ታካሚውን መመዝገብ አልተቻለም');
    }
  };

  const handleSaveProfileChanges = async () => {
    if (!selectedPatientId) return;
    try {
      await api.updatePatientProfile(selectedPatientId, {
        blood_type: editBloodType,
        rh_factor: editRhFactor,
        risk_notes: editRiskNotes
      });
      setIsEditingProfile(false);
      await handleOpenPatient(selectedPatientId);
      await loadPatients();
    } catch (err: any) {
      alert(err.message || 'መረጃውን ማዘመን አልተቻለም');
    }
  };

  const handleSendReminder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPatientId || !reminderMessage.trim()) return;
    setSendingReminder(true);
    try {
      await api.sendReminder(selectedPatientId, {
        title: reminderTitle,
        message: reminderMessage,
        reminder_type: 'appointment'
      });
      setReminderMessage('');
      await handleOpenPatient(selectedPatientId);
    } catch (err: any) {
      alert(err.message || 'ማሳሰቢያ መላክ አልተቻለም');
    } finally {
      setSendingReminder(false);
    }
  };

  const handleMarkAppointmentStatus = async (status: 'completed' | 'missed' | 'scheduled') => {
    if (!missedApptModal || !selectedPatientId) return;
    try {
      await api.updateAppointmentStatus(selectedPatientId, {
        appointmentId: missedApptModal.appointmentId,
        week: missedApptModal.week,
        appointmentDate: missedApptModal.appointmentDate,
        description: missedApptModal.description,
        status,
        missedReason: status === 'missed' ? missedReason : undefined
      });
      setMissedApptModal(null);
      setMissedReason('');
      await handleOpenPatient(selectedPatientId);
    } catch (err: any) {
      alert(err.message || 'የቀጠሮ ሁኔታ መቀየር አልተቻለም');
    }
  };

  const filteredPatients = patients.filter(p =>
    p.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    p.phone.includes(searchTerm) ||
    (p.id_number && p.id_number.toLowerCase().includes(searchTerm.toLowerCase()))
  );

  // ── Stats ────────────────────────────────────────────────────────────────
  const highRiskCount = patients.filter(p => !!p.risk_notes).length;
  const totalPatients = patients.length;

  // ── Sidebar Nav ──────────────────────────────────────────────────────────
  const navItems: { id: ClinicianView; label: string; icon: any; badge?: number }[] = [
    { id: 'patients', label: 'ታካሚዎች', icon: Users, badge: totalPatients },
    { id: 'appointments', label: 'ቀጠሮዎች', icon: Calendar },
    { id: 'reminders', label: 'መልዕክቶች', icon: Bell },
    { id: 'schedule', label: 'አቅጣጫ', icon: ClipboardList },
  ];

  const renderNavItem = (item: typeof navItems[0]) => (
    <button
      key={item.id}
      onClick={() => { setView(item.id); setSidebarOpen(false); }}
      className={cn(
        'sidebar-item w-full',
        view === item.id
          ? 'active text-white shadow-md'
          : 'text-gray-700 hover:bg-emerald-50'
      )}
      style={view === item.id ? { backgroundColor: COLORS.primary } : {}}
    >
      <item.icon className="w-5 h-5 shrink-0" />
      <span className="font-semibold text-sm">{item.label}</span>
      {item.badge !== undefined && view !== item.id && (
        <span className="ml-auto text-[10px] font-bold bg-emerald-100 text-emerald-700 px-2 py-0.5 rounded-full">
          {item.badge}
        </span>
      )}
    </button>
  );

  // ── Patients View ────────────────────────────────────────────────────────
  const renderPatientsView = () => (
    <div className="space-y-5">
      {/* Header Banner */}
      <div
        className="relative overflow-hidden rounded-2xl p-5 sm:p-6 text-white"
        style={{ background: `linear-gradient(135deg, ${COLORS.primaryDark}, ${COLORS.primary})` }}
      >
        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="text-emerald-200 text-[10px] font-bold uppercase tracking-widest">
              የጤና ባለሙያ ፖርታል
            </p>
            <h2 className="text-lg sm:text-xl font-bold mt-1 break-words">{currentUser.name}</h2>
            <p className="text-xs text-emerald-200 mt-0.5">
              {currentUser.specialty || 'Maternal Health'} &bull; {currentUser.facility_name || 'Health Facility'}
            </p>
          </div>
          <button
            onClick={() => { setShowAddModal(true); setAddError(null); setAddSuccess(null); }}
            className="w-full sm:w-auto bg-white text-emerald-800 font-bold px-4 py-2.5 rounded-xl shadow-md hover:bg-emerald-50 transition-all flex items-center justify-center gap-2 text-sm shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>ታካሚ ጨምር</span>
          </button>
        </div>
      </div>

      {/* Stats Row */}
      <div className="grid grid-cols-3 gap-3">
        <div className="bg-white rounded-2xl border border-emerald-100 p-4 shadow-sm">
          <p className="text-[10px] text-gray-500 font-bold uppercase">ጠቅላላ ታካሚዎች</p>
          <p className="text-2xl font-extrabold mt-1" style={{ color: COLORS.primary }}>{totalPatients}</p>
        </div>
        <div className="bg-white rounded-2xl border border-emerald-100 p-4 shadow-sm">
          <p className="text-[10px] text-gray-500 font-bold uppercase">ንቁ ክትትሎች</p>
          <p className="text-2xl font-extrabold mt-1 text-teal-700">
            {patients.filter(p => (p.ga_weeks || 0) < 42).length}
          </p>
        </div>
        <div className="bg-white rounded-2xl border border-amber-100 p-4 shadow-sm">
          <p className="text-[10px] text-gray-500 font-bold uppercase">ከፍተኛ ጥንቃቄ</p>
          <p className="text-2xl font-extrabold mt-1 text-amber-600">{highRiskCount}</p>
        </div>
      </div>

      {/* Search */}
      <div className="bg-white rounded-2xl border border-emerald-100 p-3 shadow-sm">
        <div className="relative">
          <Search className="w-4 h-4 absolute left-3.5 top-3 text-gray-400" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="በስም፣ በስልክ ወይም በመለያ ቁጥር ፈልግ..."
            className="w-full pl-10 pr-4 py-2.5 text-sm rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500"
          />
        </div>
      </div>

      {/* Patient List */}
      <div>
        <h3 className="text-sm font-bold text-gray-800 mb-3 px-1 flex items-center gap-2">
          <Users className="w-4 h-4 text-emerald-600" />
          የታካሚዎች ዝርዝር ({filteredPatients.length})
        </h3>
        {loading ? (
          <div className="bg-white p-12 text-center rounded-2xl border border-emerald-100 text-gray-400">
            መረጃዎችን በማምጣት ላይ...
          </div>
        ) : filteredPatients.length === 0 ? (
          <div className="bg-white p-8 text-center rounded-2xl border border-emerald-100 text-gray-500 space-y-3">
            <Users className="w-10 h-10 text-gray-300 mx-auto" />
            <p className="font-medium text-sm">ምንም የተመዘገበ ታካሚ አልተገኘም</p>
            <button
              onClick={() => setShowAddModal(true)}
              className="text-emerald-700 bg-emerald-50 hover:bg-emerald-100 font-bold px-4 py-2 rounded-xl text-xs inline-flex items-center gap-1.5 transition-all"
            >
              <Plus className="w-3.5 h-3.5" />
              አሁን ጨምር
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {filteredPatients.map((patient) => {
              let gaDisplay = `${patient.ga_weeks || 0} ሳምንት`;
              if (patient.lnmp) {
                const diffDays = Math.floor((new Date().getTime() - new Date(patient.lnmp).getTime()) / (1000 * 3600 * 24));
                const weeks = Math.floor(diffDays / 7);
                const days = diffDays % 7;
                gaDisplay = `${weeks} ሳምንት ከ ${days} ቀን`;
              }

              return (
                <button
                  key={patient.id}
                  onClick={() => handleOpenPatient(patient.id)}
                  className="bg-white rounded-2xl border border-emerald-100 p-4 text-left hover:shadow-md hover:border-emerald-300 transition-all active:scale-[0.98] w-full"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-bold text-gray-900 break-words">{patient.name}</span>
                        {patient.age && (
                          <span className="text-[11px] bg-gray-100 text-gray-600 px-2 py-0.5 rounded-full font-medium">
                            {patient.age} ዓመት
                          </span>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-gray-500 mt-1">
                        <span className="inline-flex items-center gap-1">
                          <Phone className="w-3 h-3 text-gray-400" />
                          {patient.phone}
                        </span>
                        {patient.id_number && (
                          <span className="text-[10px] bg-gray-50 text-gray-500 px-1.5 py-0.5 rounded-md border border-gray-100">
                            {patient.id_number}
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="bg-emerald-50 text-emerald-800 text-xs font-bold px-2.5 py-1.5 rounded-xl border border-emerald-100 shrink-0">
                      {gaDisplay}
                    </div>
                  </div>
                  {patient.risk_notes && (
                    <div className="mt-2.5 p-2 bg-amber-50 text-amber-800 text-[11px] rounded-xl border border-amber-100 flex items-center gap-1.5">
                      <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                      <span className="truncate">{patient.risk_notes}</span>
                    </div>
                  )}
                  <div className="mt-2.5 pt-2.5 border-t border-gray-50 flex items-center justify-between text-xs text-gray-500">
                    <span>ደም: <strong>{patient.blood_type || 'ያልተገለጸ'}</strong></span>
                    <span className="text-emerald-700 font-bold flex items-center gap-0.5">
                      ክትትል <ChevronRight className="w-3.5 h-3.5" />
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );

  // ── Patient Detail View ───────────────────────────────────────────────────
  const renderPatientDetail = () => {
    if (!patientDetails) return null;
    const p = patientDetails.patient;

    let gaDisplay = `${p.ga_weeks || 0} ሳምንት`;
    if (p.lnmp) {
      const diffDays = Math.floor((new Date().getTime() - new Date(p.lnmp).getTime()) / (1000 * 3600 * 24));
      const weeks = Math.floor(diffDays / 7);
      const days = diffDays % 7;
      gaDisplay = `${weeks} ሳምንት ከ ${days} ቀን`;
    }

    return (
      <div className="space-y-4">
        {/* Back button */}
        <button
          onClick={closePatientDetail}
          className="text-sm font-bold text-emerald-700 hover:text-emerald-900 flex items-center gap-1.5"
        >
          <ChevronDown className="w-4 h-4 rotate-90" />
          ወደ ታካሚዎች ዝርዝር ተመለስ
        </button>

        {/* Patient Info Card */}
        <div className="bg-white rounded-2xl border border-emerald-100 shadow-sm overflow-hidden">
          <div className="p-4 border-b border-emerald-50 flex items-center justify-between"
            style={{ background: `linear-gradient(135deg, ${COLORS.primaryDark}10, ${COLORS.primaryLight})` }}>
            <div>
              <h3 className="font-bold text-gray-900 text-base">{p.name}</h3>
              <p className="text-xs text-gray-500 mt-0.5">
                {p.phone} {p.id_number && `• ID: ${p.id_number}`}
              </p>
            </div>
            <div className="text-right">
              <p className="text-xs text-gray-500">የእርግዝና ሳምንት</p>
              <p className="text-lg font-extrabold" style={{ color: COLORS.primary }}>{gaDisplay}</p>
            </div>
          </div>

          {/* Pregnancy Profile */}
          <div className="p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-gray-700 uppercase tracking-wider flex items-center gap-1.5">
                <Activity className="w-3.5 h-3.5 text-emerald-600" />
                የእርግዝና መረጃ
              </span>
              <button
                onClick={() => setIsEditingProfile(!isEditingProfile)}
                className="text-xs text-emerald-700 hover:text-emerald-900 font-bold flex items-center gap-1"
              >
                <Edit3 className="w-3 h-3" />
                {isEditingProfile ? 'ሰርዝ' : 'አሻሽል'}
              </button>
            </div>

            {isEditingProfile ? (
              <div className="space-y-3 pt-2">
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[10px] font-bold text-gray-500 uppercase mb-1">የደም አይነት</label>
                    <select value={editBloodType} onChange={(e) => setEditBloodType(e.target.value)}
                      className="w-full px-3 py-2 text-xs rounded-xl border border-gray-200 bg-white">
                      {['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'].map(bt => (
                        <option key={bt} value={bt}>{bt}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-gray-500 uppercase mb-1">Rh Factor</label>
                    <select value={editRhFactor} onChange={(e) => setEditRhFactor(e.target.value)}
                      className="w-full px-3 py-2 text-xs rounded-xl border border-gray-200 bg-white">
                      <option value="+">ፖዘቲቭ (+)</option>
                      <option value="-">ኔጌቲቭ (-)</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-gray-500 uppercase mb-1">የጥንቃቄ ማስታወሻ</label>
                  <textarea rows={2} value={editRiskNotes} onChange={(e) => setEditRiskNotes(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-gray-200" />
                </div>
                <button
                  onClick={handleSaveProfileChanges}
                  className="w-full py-2.5 text-white font-bold rounded-xl text-xs flex items-center justify-center gap-2 shadow-sm"
                  style={{ backgroundColor: COLORS.primary }}
                >
                  <Save className="w-3.5 h-3.5" />
                  ለውጦቹን መዝግብ
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                <div className="bg-gray-50 p-2.5 rounded-xl">
                  <span className="text-gray-500 block text-[10px]">የመጨረሻ የወር አበባ</span>
                  <span className="font-bold text-gray-800 text-[11px]">
                    {p.lnmp ? formatEC(new Date(p.lnmp)) : 'ያልተገለጸ'}
                  </span>
                </div>
                <div className="bg-gray-50 p-2.5 rounded-xl">
                  <span className="text-gray-500 block text-[10px]">የእርግዝና ሳምንት</span>
                  <span className="font-bold text-emerald-700">{p.ga_weeks || 0} ሳምንት</span>
                </div>
                <div className="bg-gray-50 p-2.5 rounded-xl">
                  <span className="text-gray-500 block text-[10px]">የደም አይነት</span>
                  <span className="font-bold text-gray-800">{p.blood_type || 'N/A'} ({p.rh_factor || ''})</span>
                </div>
                <div className="bg-gray-50 p-2.5 rounded-xl">
                  <span className="text-gray-500 block text-[10px]">እድሜ</span>
                  <span className="font-bold text-gray-800">{p.age || 'N/A'} ዓመት</span>
                </div>
              </div>
            )}

            {p.risk_notes && !isEditingProfile && (
              <div className="p-3 bg-amber-50 text-amber-900 rounded-xl border border-amber-200 text-xs flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                <span><strong>ልዩ ክትትል፡</strong> {p.risk_notes}</span>
              </div>
            )}
          </div>
        </div>

        {/* ANC Appointments */}
        <div className="bg-white rounded-2xl border border-emerald-100 shadow-sm overflow-hidden">
          <div className="p-4 border-b border-emerald-50 flex items-center gap-2">
            <Calendar className="w-4 h-4 text-emerald-600" />
            <h4 className="font-bold text-sm text-gray-900">የANC ቀጠሮዎች</h4>
          </div>
          <div className="divide-y divide-gray-50">
            {[12, 20, 26, 30, 34, 36, 38, 40, 41, 42].map((week) => {
              const existingAppt = patientDetails.appointments.find(a => a.week === week);
              const status = existingAppt?.status || 'scheduled';
              let apptDateStr = 'ተለዋዋጭ';
              let rawDate = new Date();
              if (p.lnmp) {
                rawDate = new Date(p.lnmp);
                rawDate.setDate(rawDate.getDate() + week * 7);
                apptDateStr = formatEC(rawDate);
              }

              const statusBadge: Record<string, { bg: string; text: string; icon: any }> = {
                completed: { bg: 'bg-emerald-100', text: 'text-emerald-800', icon: CheckCircle2 },
                missed: { bg: 'bg-red-100', text: 'text-red-800', icon: AlertTriangle },
                scheduled: { bg: 'bg-gray-100', text: 'text-gray-600', icon: Clock },
              };
              const badge = statusBadge[status] || statusBadge.scheduled;

              return (
                <div key={week} className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 hover:bg-gray-50 transition-colors">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-sm text-gray-800">ሳምንት {week}</span>
                      <span className={cn('text-[10px] font-bold px-2 py-0.5 rounded-full inline-flex items-center gap-1', badge.bg, badge.text)}>
                        <badge.icon className="w-3 h-3" />
                        {status === 'completed' ? 'ተጠናቋል' : status === 'missed' ? 'አምልጧል' : 'በመጠባበቅ'}
                      </span>
                    </div>
                    <div className="text-gray-500 text-[11px] mt-0.5">
                      {apptDateStr} {existingAppt?.missed_reason && `• ምክንያት: ${existingAppt.missed_reason}`}
                    </div>
                  </div>
                  <button
                    onClick={() => setMissedApptModal({
                      show: true,
                      week,
                      appointmentId: existingAppt?.id,
                      description: `${week}ኛው ሳምንት ክትትል`,
                      appointmentDate: rawDate.toISOString()
                    })}
                    className="px-3 py-1.5 bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold rounded-lg text-[11px] transition-all shrink-0 cursor-pointer"
                  >
                    ሁኔታ ቀይር
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        {/* Send Reminder */}
        <div className="bg-white rounded-2xl border border-emerald-100 shadow-sm p-4 space-y-3">
          <h4 className="font-bold text-sm text-gray-900 flex items-center gap-2">
            <Bell className="w-4 h-4 text-emerald-600" />
            ለታካሚው ማሳሰቢያ ይላኩ
          </h4>
          <form onSubmit={handleSendReminder} className="space-y-2.5">
            <input
              type="text"
              value={reminderTitle}
              onChange={(e) => setReminderTitle(e.target.value)}
              placeholder="የማሳሰቢያው ርዕስ"
              className="w-full px-3 py-2 text-xs rounded-xl border border-gray-200 bg-white"
            />
            <textarea
              rows={2}
              value={reminderMessage}
              onChange={(e) => setReminderMessage(e.target.value)}
              placeholder="መልዕክትዎን እዚህ ይጻፉ..."
              className="w-full px-3 py-2 text-xs rounded-xl border border-gray-200 bg-white"
            />
            <button
              type="submit"
              disabled={sendingReminder}
              className="w-full py-2.5 text-white font-bold rounded-xl text-xs flex items-center justify-center gap-2 shadow-sm hover:brightness-110 transition-all disabled:opacity-50 cursor-pointer"
              style={{ backgroundColor: COLORS.primary }}
            >
              <Send className="w-3.5 h-3.5" />
              {sendingReminder ? 'በመላክ ላይ...' : 'ማሳሰቢያ ላክ'}
            </button>
          </form>

          {/* Previous Reminders */}
          {patientDetails.reminders?.length > 0 && (
            <div className="pt-2 border-t border-gray-100 space-y-1.5">
              <span className="text-[10px] font-bold text-gray-500 uppercase">የተላኩ የቀድሞ መልዕክቶች:</span>
              <div className="space-y-1 max-h-32 overflow-y-auto">
                {patientDetails.reminders.map((r) => (
                  <div key={r.id} className="p-2 bg-emerald-50 rounded-lg border border-emerald-100 text-[11px]">
                    <div className="font-bold text-gray-800">{r.title}</div>
                    <div className="text-gray-600">{r.message}</div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    );
  };

  // ── Schedule View ────────────────────────────────────────────────────────
  const renderScheduleView = () => (
    <div className="space-y-5">
      <div className="flex items-center gap-2">
        <div className="w-10 h-10 rounded-xl flex items-center justify-center text-white" style={{ backgroundColor: COLORS.primary }}>
          <ClipboardList className="w-5 h-5" />
        </div>
        <div>
          <h3 className="font-bold text-gray-900">የቀጠሮ አቅጣጫ</h3>
          <p className="text-[11px] text-gray-500">አስተዳደግ እና ምክሮች</p>
        </div>
      </div>
      <div className="bg-white rounded-2xl border border-emerald-100 shadow-sm p-4">
        <p className="text-xs text-gray-500 mb-3">እስካሁን የተመዘገቡት {totalPatients} ታካሚዎችን ይከታተሉ።</p>
        <p className="text-xs text-gray-400">በዚህ ክፍል ውስጥ ቀጣይ ማሻሻያዎች ይመጣሉ።</p>
      </div>
    </div>
  );

  const renderRemindersView = () => (
    <div className="space-y-5">
      <div className="flex items-center gap-2">
        <div className="w-10 h-10 rounded-xl flex items-center justify-center text-white" style={{ backgroundColor: COLORS.primary }}>
          <Bell className="w-5 h-5" />
        </div>
        <div>
          <h3 className="font-bold text-gray-900">መልዕክቶች</h3>
          <p className="text-[11px] text-gray-500">የተላኩ ማሳሰቢያዎች</p>
        </div>
      </div>
      <div className="bg-white rounded-2xl border border-emerald-100 shadow-sm p-4">
        <p className="text-xs text-gray-400">ምንም የተላኩ መልዕክቶች አሉ።</p>
      </div>
    </div>
  );

  // ── Main render ──────────────────────────────────────────────────────────
  return (
    <div data-portal="clinician" className="flex min-h-[calc(100vh-4rem)]">
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex w-56 bg-white border-r border-emerald-100 flex-col shrink-0">
        <div className="p-4 border-b border-emerald-50">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl flex items-center justify-center text-white text-sm font-bold" style={{ backgroundColor: COLORS.primary }}>
              <Stethoscope className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-sm font-bold text-gray-900">ባለሙያ ፖርታል</h1>
              <p className="text-[10px] text-gray-500">Maternal Health</p>
            </div>
          </div>
        </div>
        <nav className="flex-1 p-3 space-y-1">
          {navItems.map(renderNavItem)}
        </nav>
        <div className="p-3 border-t border-emerald-50">
          <div className="flex items-center gap-2.5 px-3 py-2">
            <div className="w-8 h-8 rounded-full bg-emerald-100 flex items-center justify-center text-emerald-700 text-xs font-bold">
              {currentUser.name.split(' ').map(n => n[0]).join('').slice(0, 2)}
            </div>
            <div className="min-w-0">
              <p className="text-xs font-bold text-gray-900 truncate">{currentUser.name.split(' ')[0]}</p>
              <p className="text-[10px] text-gray-500 truncate">ባለሙያ</p>
            </div>
          </div>
        </div>
      </aside>

      {/* Mobile Header */}
      <div className="md:hidden fixed top-0 left-0 right-0 z-40 bg-white border-b border-emerald-100 px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg flex items-center justify-center text-white text-xs font-bold" style={{ backgroundColor: COLORS.primary }}>
            <Stethoscope className="w-4 h-4" />
          </div>
          <span className="font-bold text-sm text-gray-900">ባለሙያ ፖርታል</span>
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
        {selectedPatientId && view === 'appointments' ? (
          renderPatientDetail()
        ) : (
          <>
            {view === 'patients' && renderPatientsView()}
            {view === 'appointments' && !selectedPatientId && (
              <div className="text-center py-20 text-gray-400">
                ታካሚን ይምረጡ እና የቀጠሮ ዝርዝር ይመልከቱ
              </div>
            )}
            {view === 'reminders' && renderRemindersView()}
            {view === 'schedule' && renderScheduleView()}
          </>
        )}
      </main>

      {/* ── Modals ───────────────────────────────────────────────────────── */}
      {typeof document !== 'undefined' && createPortal(
        <>
          {/* Add Patient Modal */}
          <AnimatePresence>
            {showAddModal && (
              <div className="fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-sm">
                <motion.div
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.95 }}
                  className="bg-white rounded-3xl shadow-2xl max-w-md w-full overflow-hidden flex flex-col max-h-[90dvh]"
                >
                  <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between shrink-0"
                    style={{ backgroundColor: `${COLORS.primary}10` }}>
                    <h3 className="font-bold text-sm flex items-center gap-2" style={{ color: COLORS.primaryDark }}>
                      <UserPlus className="w-5 h-5" />
                      ታካሚ ጨምር
                    </h3>
                    <button type="button" onClick={() => setShowAddModal(false)} className="p-1.5 rounded-lg hover:bg-gray-100">
                      <X className="w-5 h-5 text-gray-500" />
                    </button>
                  </div>
                  <div className="p-4 sm:p-6 overflow-y-auto space-y-4">
                    <div className="grid grid-cols-2 gap-1 bg-gray-100 p-1 rounded-xl">
                      <button
                        type="button"
                        onClick={() => { setAddMode('credentials'); setAddError(null); setAddSuccess(null); }}
                        className={cn('py-2 px-2 text-[11px] font-bold rounded-lg transition-all leading-tight',
                          addMode === 'credentials' ? 'bg-white shadow-sm text-emerald-800' : 'text-gray-500')}
                      >
                        በስልክ እና የይለፍ ቃል
                      </button>
                      <button
                        type="button"
                        onClick={() => { setAddMode('new'); setAddError(null); setAddSuccess(null); }}
                        className={cn('py-2 px-2 text-[11px] font-bold rounded-lg transition-all leading-tight',
                          addMode === 'new' ? 'bg-white shadow-sm text-emerald-800' : 'text-gray-500')}
                      >
                        አዲስ መመዝገቢያ
                      </button>
                    </div>

                    {addError && (
                      <div className="p-3 bg-red-50 text-red-600 rounded-xl text-xs flex items-center gap-2 border border-red-200">
                        <AlertTriangle className="w-4 h-4 shrink-0" />
                        <span>{addError}</span>
                      </div>
                    )}
                    {addSuccess && (
                      <div className="p-3 bg-emerald-50 text-emerald-700 rounded-xl text-xs flex items-center gap-2 border border-emerald-200">
                        <CheckCircle2 className="w-4 h-4 shrink-0" />
                        <span>{addSuccess}</span>
                      </div>
                    )}

                    {addMode === 'credentials' ? (
                      <form onSubmit={handleAddByCredentials} className="space-y-3">
                        <div className="p-3 rounded-xl text-xs border" style={{ backgroundColor: `${COLORS.primaryLight}`, borderColor: COLORS.border }}>
                          💡 የታካሚውን ስልክ ቁጥር እና የይለፍ ቃል ያስገቡ ወደ ክትትል ዝርዝርዎ ለማካተት።
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-gray-700 mb-1">ስልክ ቁጥር *</label>
                          <input type="tel" required value={credPhone} onChange={(e) => setCredPhone(e.target.value)} placeholder="09..."
                            className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-emerald-500/30" />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-gray-700 mb-1">የይለፍ ቃል *</label>
                          <input type="password" required value={credPassword} onChange={(e) => setCredPassword(e.target.value)} placeholder="••••••••"
                            className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-emerald-500/30" />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-gray-700 mb-1">ማስታወሻ</label>
                          <textarea rows={2} value={credNotes} onChange={(e) => setCredNotes(e.target.value)}
                            className="w-full px-3.5 py-2 text-sm rounded-xl border border-gray-200" />
                        </div>
                        <button type="submit" className="w-full py-3 text-white font-bold rounded-xl shadow-md text-sm flex items-center justify-center gap-2"
                          style={{ backgroundColor: COLORS.primary }}>
                          <Plus className="w-4 h-4" />
                          አገናኝ (Link Patient)
                        </button>
                      </form>
                    ) : (
                      <form onSubmit={handleRegisterNewPatient} className="space-y-3">
                        <div>
                          <label className="block text-xs font-semibold text-gray-700 mb-1">ሙሉ ስም *</label>
                          <input type="text" required value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="ለምሳሌ፡ ጽዮን ተስፋዬ"
                            className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-gray-200 focus:ring-2 focus:ring-emerald-500/30" />
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <label className="block text-xs font-semibold text-gray-700 mb-1">ስልክ ቁጥር *</label>
                            <input type="tel" required value={newPhone} onChange={(e) => setNewPhone(e.target.value)} placeholder="0911..."
                              className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-gray-200" />
                          </div>
                          <div>
                            <label className="block text-xs font-semibold text-gray-700 mb-1">እድሜ</label>
                            <input type="number" value={newAge} onChange={(e) => setNewAge(e.target.value)} placeholder="24"
                              className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-gray-200" />
                          </div>
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-gray-700 mb-1">የመጨረሻ የወር አበባ (LNMP)</label>
                          <EthiopianDatePicker value={newLnmp} onChange={(iso) => setNewLnmp(iso)} />
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <label className="block text-xs font-semibold text-gray-700 mb-1">የደም አይነት</label>
                            <select value={newBloodType} onChange={(e) => setNewBloodType(e.target.value)}
                              className="w-full px-3 py-2 text-sm rounded-xl border border-gray-200 bg-white">
                              {['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'].map(bt => <option key={bt} value={bt}>{bt}</option>)}
                            </select>
                          </div>
                          <div>
                            <label className="block text-xs font-semibold text-gray-700 mb-1">Rh Factor</label>
                            <select value={newRhFactor} onChange={(e) => setNewRhFactor(e.target.value)}
                              className="w-full px-3 py-2 text-sm rounded-xl border border-gray-200 bg-white">
                              <option value="+">ፖዘቲቭ (+)</option>
                              <option value="-">ኔጌቲቭ (-)</option>
                            </select>
                          </div>
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-gray-700 mb-1">የጥንቃቄ ማስታወሻ</label>
                          <textarea rows={2} value={newRiskNotes} onChange={(e) => setNewRiskNotes(e.target.value)} placeholder="አለርጂ፣ ግፊት፣ ስኳር..."
                            className="w-full px-3.5 py-2 text-sm rounded-xl border border-gray-200" />
                        </div>
                        <button type="submit" className="w-full py-3 text-white font-bold rounded-xl shadow-md text-sm"
                          style={{ backgroundColor: COLORS.primary }}>
                          ታካሚውን መዝግብ
                        </button>
                      </form>
                    )}
                  </div>
                </motion.div>
              </div>
            )}
          </AnimatePresence>

          {/* Missed Appointment Modal */}
          <AnimatePresence>
            {missedApptModal && (
              <div className="fixed inset-0 z-[110] flex items-center justify-center p-3 bg-black/60 backdrop-blur-sm">
                <motion.div
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.95 }}
                  className="bg-white rounded-3xl shadow-2xl max-w-sm w-full p-5 space-y-4 max-h-[90dvh] overflow-y-auto"
                >
                  <div className="flex items-center justify-between">
                    <h4 className="font-bold text-sm text-gray-900">የቀጠሮ ሁኔታ ማዘመኛ</h4>
                    <button type="button" onClick={() => setMissedApptModal(null)}><X className="w-4 h-4 text-gray-400" /></button>
                  </div>
                  <p className="text-xs text-gray-600">
                    ለሳምንት <strong>{missedApptModal.week}</strong> ክትትል የታካሚውን ሁኔታ ይምረጡ።
                  </p>
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1">ምክንያት</label>
                    <input type="text" value={missedReason} onChange={(e) => setMissedReason(e.target.value)} placeholder="ለምሳሌ፡ የትራንስፖርት እጥረት..."
                      className="w-full px-3 py-2 text-xs rounded-xl border border-gray-200" />
                  </div>
                  <div className="space-y-2 pt-2">
                    <button type="button" onClick={() => handleMarkAppointmentStatus('completed')}
                      className="w-full py-2.5 text-white font-bold rounded-xl text-xs flex items-center justify-center gap-2"
                      style={{ backgroundColor: COLORS.success }}>
                      <CheckCircle2 className="w-4 h-4" /> ተጠናቋል
                    </button>
                    <button type="button" onClick={() => handleMarkAppointmentStatus('missed')}
                      className="w-full py-2.5 bg-red-600 text-white font-bold rounded-xl text-xs flex items-center justify-center gap-2">
                      <AlertTriangle className="w-4 h-4" /> አምልጧል
                    </button>
                    <button type="button" onClick={() => handleMarkAppointmentStatus('scheduled')}
                      className="w-full py-2 bg-gray-100 text-gray-700 font-bold rounded-xl text-xs cursor-pointer">
                      ወደ መደበኛ ቀጠሮ መልስ
                    </button>
                  </div>
                </motion.div>
              </div>
            )}
          </AnimatePresence>
        </>,
        document.body
      )}
    </div>
  );
};
