export interface User {
  id: number;
  phone: string;
  id_number?: string;
  name: string;
  role: 'patient' | 'clinician' | 'admin';
  age?: string;
  specialty?: string;
  facility_name?: string;
  created_at?: string;
  is_active?: boolean;
}

export interface PatientData {
  id?: number;
  name: string;
  phone?: string;
  id_number?: string;
  age: string;
  lnmp?: string; // ISO date string
  gaAtDate?: {
    weeks: number;
    days: number;
    date: string; // ISO date string when GA was known
  };
  ga_weeks?: number;
  ga_days?: number;
  calculationMethod: 'lnmp' | 'ga';
  calculation_method?: 'lnmp' | 'ga';
  blood_type?: string;
  rh_factor?: string;
  risk_notes?: string;
  emergency_contact?: string;
  quizProgress?: {
    totalScore: number;
    sectionResults: {
      [sectionId: number]: {
        score: number;
        total: number;
        isCompleted: boolean;
        answeredCount: number;
      }
    };
  };
}

export interface Appointment {
  week: number;
  date: Date;
  rawDate?: Date;
  description: string;
}

export interface CustomHoliday {
  id?: number;
  name: string;
  holiday_date: string; // YYYY-MM-DD (Gregorian)
  calendar_type?: 'ethiopian' | 'gregorian';
  created_at?: string;
}

export interface AppointmentRecord {
  id: number;
  patient_id: number;
  week: number;
  appointment_date: string;
  description: string;
  status: 'scheduled' | 'completed' | 'missed' | 'rescheduled';
  missed_reason?: string;
  marked_by?: number;
  marked_by_name?: string;
  clinician_notes?: string;
  created_at?: string;
}

export interface ReminderRecord {
  id: number;
  patient_id: number;
  clinician_id?: number;
  clinician_name?: string;
  title: string;
  message: string;
  reminder_type: 'appointment' | 'medication' | 'warning' | 'general';
  due_date?: string;
  is_read: boolean;
  created_at: string;
}

export interface ClinicianPatientSummary {
  id: number;
  name: string;
  phone: string;
  age?: string;
  id_number?: string;
  lnmp?: string;
  ga_weeks?: number;
  ga_days?: number;
  ga_known_date?: string;
  calculation_method?: 'lnmp' | 'ga';
  blood_type?: string;
  rh_factor?: string;
  risk_notes?: string;
  emergency_contact?: string;
  is_active?: boolean;
  assigned_at?: string;
  assignment_notes?: string;
  appointments?: AppointmentSummary[];
}

/** Compact visit-status record embedded in staff patient lists. */
export interface AppointmentSummary {
  id: number;
  week: number;
  status: 'scheduled' | 'completed' | 'missed' | 'rescheduled';
  missed_reason?: string | null;
  appointment_date?: string;
  marked_at?: string | null;
}

/** Row of GET /api/admin/patients. */
export interface AdminPatientRow extends ClinicianPatientSummary {
  created_at?: string;
  clinicians: { id: number; name: string; facility?: string }[];
}

/** Row of GET /api/admin/clinicians. */
export interface AdminClinicianRow {
  id: number;
  name: string;
  phone: string;
  id_number?: string;
  specialty?: string;
  facility_name?: string;
  created_at?: string;
  is_active?: boolean;
  patient_count: number;
  patients: { id: number; name: string; phone: string; age?: string }[];
}

export interface AdminAccountRow {
  id: number;
  name: string;
  phone: string;
  id_number?: string;
  created_at?: string;
  is_active?: boolean;
}

/** A message as listed in the clinician's Messages tab. */
export interface SentReminder extends ReminderRecord {
  patient_name?: string;
  patient_phone?: string;
}

export interface AdminStats {
  totalPatients: number;
  totalClinicians: number;
  missedAppointments: number;
  scheduledAppointments: number;
  completedAppointments?: number;
  unassignedPatients?: number;
}
