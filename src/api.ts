import {
  User, PatientData, AppointmentRecord, ReminderRecord, ClinicianPatientSummary, AdminStats, CustomHoliday,
  AdminPatientRow, AdminClinicianRow, AdminAccountRow, SentReminder
} from './types';

/** Pregnancy and contact fields shared by every "register a patient" form. */
export interface NewPatientPayload {
  phone: string;
  name: string;
  age?: string;
  id_number?: string;
  password?: string;
  lnmp?: string;
  ga_weeks?: number;
  ga_days?: number;
  ga_known_date?: string;
  calculation_method?: 'lnmp' | 'ga';
  blood_type?: string;
  rh_factor?: string;
  risk_notes?: string;
  emergency_contact?: string;
  notes?: string;
}

function getApiBase(): string {
  if (typeof window !== 'undefined') {
    // If running in a subdirectory on cPanel, e.g. /Enat-agar1/
    const pathname = window.location.pathname.replace(/\/index\.html$/i, '').replace(/\/$/, '');
    return pathname ? `${pathname}/api` : '/api';
  }
  return '/api';
}

export function getAuthToken(): string | null {
  return localStorage.getItem('enatagar_token');
}

export function setAuthToken(token: string | null) {
  if (token) {
    localStorage.setItem('enatagar_token', token);
  } else {
    localStorage.removeItem('enatagar_token');
  }
}

async function request<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const token = getAuthToken();
  const headers: HeadersInit = {
    'Content-Type': 'application/json',
    ...(options.headers || {})
  };

  if (token) {
    (headers as any)['Authorization'] = `Bearer ${token}`;
  }

  const apiBase = getApiBase();
  const response = await fetch(`${apiBase}${endpoint}`, {
    ...options,
    headers
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(data.error || `Request failed with status ${response.status}`);
  }

  return data as T;
}

export const api = {
  // --- AUTH ---
  async register(payload: {
    phone: string;
    password: string;
    name: string;
    role?: 'patient' | 'clinician' | 'admin';
    id_number?: string;
    age?: string;
    specialty?: string;
    facility_name?: string;
  }) {
    const res = await request<{ message: string; token: string; user: User }>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
    setAuthToken(res.token);
    return res;
  },

  async login(phone: string, password: string) {
    const res = await request<{ message: string; token: string; user: User }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ phone, password })
    });
    setAuthToken(res.token);
    return res;
  },

  async getMe() {
    return request<{ user: User; profile: any }>('/auth/me');
  },

  async changePassword(currentPassword: string, newPassword: string) {
    return request<{ message: string }>('/auth/password', {
      method: 'PUT',
      body: JSON.stringify({ current_password: currentPassword, new_password: newPassword })
    });
  },

  async updateMyStaffProfile(payload: { name?: string; specialty?: string; facility_name?: string }) {
    return request<{ message: string; user: User }>('/auth/profile', {
      method: 'PUT',
      body: JSON.stringify(payload)
    });
  },

  async getHealth() {
    return request<{ status: string; postgresConnected: boolean; postgresError?: string | null; timestamp: string }>('/health');
  },

  logout() {
    setAuthToken(null);
  },

  // --- PATIENTS ---
  async getMyPatientProfile() {
    return request<{ profile: any; appointments: AppointmentRecord[]; reminders: ReminderRecord[] }>('/patients/me');
  },

  async syncMyPatientProfile(payload: Partial<PatientData> & {
    ga_known_date?: string;
    quiz_progress?: any;
  }) {
    return request<{ message: string; profile: any }>('/patients/me', {
      method: 'PUT',
      body: JSON.stringify(payload)
    });
  },

  async getMyReminders() {
    return request<{ reminders: ReminderRecord[] }>('/patients/reminders');
  },

  // --- CLINICIANS ---
  async getClinicianPatients() {
    return request<{ patients: ClinicianPatientSummary[] }>('/clinician/patients');
  },

  async addPatientByCredentials(phone: string, password: string, notes?: string) {
    return request<{ message: string; patient: any }>('/clinician/patients/add-by-credentials', {
      method: 'POST',
      body: JSON.stringify({ phone, password, notes })
    });
  },

  async getSentReminders() {
    return request<{ reminders: SentReminder[] }>('/clinician/reminders');
  },

  async sendBulkReminder(payload: { patient_ids: number[]; title: string; message: string; reminder_type?: string }) {
    return request<{ message: string; sent: number[]; skipped: number[] }>('/clinician/reminders/bulk', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  },

  async registerNewPatient(payload: NewPatientPayload) {
    return request<{ message: string; patient: any }>('/clinician/patients/register-new', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  },

  async getPatientDetails(id: number) {
    return request<{ patient: any; appointments: AppointmentRecord[]; reminders: ReminderRecord[] }>(`/clinician/patients/${id}`);
  },

  async updatePatientProfile(id: number, payload: any) {
    return request<{ message: string; profile: any }>(`/clinician/patients/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload)
    });
  },

  async updateAppointmentStatus(patientId: number, payload: {
    appointmentId?: number;
    week?: number;
    appointmentDate?: string;
    description?: string;
    status: 'scheduled' | 'completed' | 'missed' | 'rescheduled';
    missedReason?: string;
    notes?: string;
  }) {
    return request<{ message: string; appointment: AppointmentRecord }>(`/clinician/patients/${patientId}/appointment-status`, {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  },

  async sendReminder(patientId: number, payload: {
    title: string;
    message: string;
    reminder_type?: string;
    due_date?: string;
  }) {
    return request<{ message: string; reminder: ReminderRecord }>(`/clinician/patients/${patientId}/send-reminder`, {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  },

  // --- ADMIN ---
  async getAdminOverview() {
    return request<{ stats: AdminStats }>('/admin/overview');
  },

  async getAllPatients() {
    return request<{ patients: AdminPatientRow[] }>('/admin/patients');
  },

  async getAllClinicians() {
    return request<{ clinicians: AdminClinicianRow[] }>('/admin/clinicians');
  },

  async getAllAdmins() {
    return request<{ admins: AdminAccountRow[] }>('/admin/admins');
  },

  async createAdmin(payload: { phone: string; name: string; password?: string; id_number?: string }) {
    return request<{ message: string; admin: AdminAccountRow; tempPassword?: string }>('/admin/admins', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  },

  async adminRegisterPatient(payload: NewPatientPayload & { clinician_id?: number }) {
    return request<{ message: string; patient: any; tempPassword?: string }>('/admin/patients', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  },

  async assignPatient(patientId: number, clinicianId: number, move = false) {
    return request<{ message: string }>('/admin/assignments', {
      method: 'POST',
      body: JSON.stringify({ patient_id: patientId, clinician_id: clinicianId, move })
    });
  },

  async unassignPatient(clinicianId: number, patientId: number) {
    return request<{ message: string }>(`/admin/assignments/${clinicianId}/${patientId}`, {
      method: 'DELETE'
    });
  },

  async setUserActive(userId: number, isActive: boolean) {
    return request<{ message: string; is_active: boolean }>(`/admin/users/${userId}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ is_active: isActive })
    });
  },

  async resetUserPassword(userId: number, password?: string) {
    return request<{ message: string; tempPassword?: string }>(`/admin/users/${userId}/reset-password`, {
      method: 'POST',
      body: JSON.stringify(password ? { password } : {})
    });
  },

  async createClinician(payload: {
    phone: string;
    name: string;
    password?: string;
    id_number?: string;
    specialty?: string;
    facility_name?: string;
  }) {
    return request<{ message: string; clinician: any; tempPassword?: string }>('/admin/clinicians', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  },

  // --- HOLIDAYS ---
  async getHolidays() {
    return request<{ holidays: CustomHoliday[] }>('/holidays');
  },

  async createHoliday(payload: {
    name: string;
    holiday_date: string;
    calendar_type: 'ethiopian' | 'gregorian';
  }) {
    return request<{ message: string; holiday: CustomHoliday }>('/admin/holidays', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  },

  async deleteHoliday(id: number) {
    return request<{ message: string }>(`/admin/holidays/${id}`, {
      method: 'DELETE'
    });
  }
};
