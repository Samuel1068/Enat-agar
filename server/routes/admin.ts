import { Router, Response } from 'express';
import bcrypt from 'bcryptjs';
import { dataService } from '../dataService.js';
import { authenticateToken, requireRole, AuthRequest } from '../middleware/auth.js';
import { generateTempPassword } from '../utils/password.js';

const router = Router();

// Apply admin authentication
router.use(authenticateToken);
router.use(requireRole('admin'));

// GET /api/admin/overview - Overall metrics
router.get('/overview', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const stats = await dataService.getAdminStats();
    res.json({ stats });
  } catch (err: any) {
    console.error('Admin overview error:', err);
    res.status(500).json({ error: 'Failed to retrieve admin stats' });
  }
});

// GET /api/admin/patients - Watch all patient profiles
router.get('/patients', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const patients = await dataService.getAllPatients();
    res.json({ patients });
  } catch (err: any) {
    console.error('Admin get patients error:', err);
    res.status(500).json({ error: 'Failed to retrieve all patients' });
  }
});

// GET /api/admin/clinicians - Watch all clinicians and their assigned patient lists
router.get('/clinicians', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const clinicians = await dataService.getAllCliniciansWithPatients();
    res.json({ clinicians });
  } catch (err: any) {
    console.error('Admin get clinicians error:', err);
    res.status(500).json({ error: 'Failed to retrieve clinicians' });
  }
});

// POST /api/admin/clinicians - Create a new clinician account
router.post('/clinicians', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { phone, id_number, password, name, specialty, facility_name } = req.body;

    if (!phone || !name) {
      res.status(400).json({ error: 'ስልክ ቁጥር እና ስም ያስፈልጋል (Phone and name are required)' });
      return;
    }

    const cleanPhone = String(phone).trim();
    const existing = await dataService.getUserByPhone(cleanPhone);
    if (existing) {
      res.status(400).json({ error: 'This phone number is already registered' });
      return;
    }

    const rawPassword = password ? String(password) : generateTempPassword();
    const password_hash = await bcrypt.hash(rawPassword, 10);
    const newClinician = await dataService.createUser({
      phone: cleanPhone,
      id_number: id_number ? id_number.trim() : undefined,
      password_hash,
      name: name.trim(),
      role: 'clinician',
      specialty: specialty || 'General Midwife',
      facility_name: facility_name || 'Health Center'
    });

    res.status(201).json({
      message: 'Clinician account created successfully',
      clinician: {
        id: newClinician.id,
        phone: newClinician.phone,
        name: newClinician.name,
        specialty: newClinician.specialty,
        facility_name: newClinician.facility_name,
        created_at: newClinician.created_at
      },
      tempPassword: password ? undefined : rawPassword
    });
  } catch (err: any) {
    console.error('Admin create clinician error:', err);
    res.status(500).json({ error: 'Failed to create clinician account' });
  }
});

// GET /api/admin/admins - List system administrators
router.get('/admins', async (_req: AuthRequest, res: Response): Promise<void> => {
  try {
    const admins = await dataService.getAllAdmins();
    res.json({ admins });
  } catch (err: any) {
    console.error('Admin get admins error:', err);
    res.status(500).json({ error: 'Failed to retrieve administrators' });
  }
});

// POST /api/admin/admins - Create another administrator account
router.post('/admins', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { phone, id_number, password, name } = req.body;
    if (!phone || !name) {
      res.status(400).json({ error: 'ስልክ ቁጥር እና ስም ያስፈልጋል (Phone and name are required)' });
      return;
    }
    const cleanPhone = String(phone).trim();
    if (await dataService.getUserByPhone(cleanPhone)) {
      res.status(400).json({ error: 'ይህ ስልክ ቁጥር ቀድሞውኑ ተመዝግቧል (This phone number is already registered)' });
      return;
    }
    const rawPassword = password ? String(password) : generateTempPassword();
    const admin = await dataService.createUser({
      phone: cleanPhone,
      id_number: id_number ? String(id_number).trim() : undefined,
      password_hash: await bcrypt.hash(rawPassword, 10),
      name: String(name).trim(),
      role: 'admin'
    });
    res.status(201).json({
      message: 'Administrator account created',
      admin: { id: admin.id, name: admin.name, phone: admin.phone, created_at: admin.created_at },
      tempPassword: password ? undefined : rawPassword
    });
  } catch (err: any) {
    console.error('Admin create admin error:', err);
    res.status(500).json({ error: 'Failed to create administrator' });
  }
});

// POST /api/admin/patients - Register a patient, optionally assigning a clinician
router.post('/patients', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const {
      phone, name, age, id_number, password, lnmp, ga_weeks, ga_days, ga_known_date,
      calculation_method, blood_type, rh_factor, risk_notes, emergency_contact, clinician_id
    } = req.body;

    if (!phone || !name) {
      res.status(400).json({ error: 'ስልክ ቁጥር እና ስም ያስፈልጋል (Phone and name are required)' });
      return;
    }
    const cleanPhone = String(phone).trim();
    if (await dataService.getUserByPhone(cleanPhone)) {
      res.status(400).json({ error: 'ይህ ስልክ ቁጥር ቀድሞውኑ ተመዝግቧል (This phone number is already registered)' });
      return;
    }

    let clinicianId: number | null = null;
    if (clinician_id) {
      clinicianId = parseInt(clinician_id, 10);
      const clinician = await dataService.getUserById(clinicianId);
      if (!clinician || clinician.role !== 'clinician') {
        res.status(400).json({ error: 'የተመረጠው ባለሙያ አልተገኘም (Selected clinician not found)' });
        return;
      }
    }

    const rawPassword = password ? String(password) : generateTempPassword();
    const newUser = await dataService.createUser({
      phone: cleanPhone,
      id_number: id_number ? String(id_number).trim() : undefined,
      password_hash: await bcrypt.hash(rawPassword, 10),
      name: String(name).trim(),
      role: 'patient',
      age: age ? String(age) : undefined
    });

    await dataService.upsertPatientProfile(newUser.id, {
      lnmp,
      ga_weeks: ga_weeks !== undefined && ga_weeks !== '' ? parseInt(ga_weeks, 10) : undefined,
      ga_days: ga_days !== undefined && ga_days !== '' ? parseInt(ga_days, 10) : undefined,
      ga_known_date,
      calculation_method: calculation_method === 'ga' ? 'ga' : 'lnmp',
      blood_type,
      rh_factor,
      risk_notes,
      emergency_contact
    });

    if (clinicianId) {
      await dataService.assignPatientToClinician(clinicianId, newUser.id, 'Registered by administrator');
    }

    res.status(201).json({
      message: 'Patient registered successfully',
      patient: { id: newUser.id, name: newUser.name, phone: newUser.phone },
      tempPassword: password ? undefined : rawPassword
    });
  } catch (err: any) {
    console.error('Admin register patient error:', err);
    res.status(500).json({ error: 'Failed to register patient' });
  }
});

// POST /api/admin/assignments - Link a patient to a clinician (move=true removes other links first)
router.post('/assignments', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const patientId = parseInt(req.body.patient_id, 10);
    const clinicianId = parseInt(req.body.clinician_id, 10);
    if (isNaN(patientId) || isNaN(clinicianId)) {
      res.status(400).json({ error: 'Patient and clinician are required' });
      return;
    }
    const [patient, clinician] = await Promise.all([
      dataService.getUserById(patientId),
      dataService.getUserById(clinicianId)
    ]);
    if (!patient || patient.role !== 'patient') {
      res.status(404).json({ error: 'Patient not found' });
      return;
    }
    if (!clinician || clinician.role !== 'clinician') {
      res.status(404).json({ error: 'Clinician not found' });
      return;
    }
    if (req.body.move) {
      await dataService.unassignPatientFromAll(patientId);
    }
    const assignment = await dataService.assignPatientToClinician(
      clinicianId,
      patientId,
      req.body.notes ? String(req.body.notes) : 'Assigned by administrator'
    );
    res.status(201).json({ message: 'Patient assigned', assignment });
  } catch (err: any) {
    console.error('Admin assign patient error:', err);
    res.status(500).json({ error: 'Failed to assign patient' });
  }
});

// DELETE /api/admin/assignments/:clinicianId/:patientId - Remove a patient from a clinician's list
router.delete('/assignments/:clinicianId/:patientId', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const clinicianId = parseInt(req.params.clinicianId, 10);
    const patientId = parseInt(req.params.patientId, 10);
    if (isNaN(clinicianId) || isNaN(patientId)) {
      res.status(400).json({ error: 'Invalid IDs' });
      return;
    }
    await dataService.unassignPatient(clinicianId, patientId);
    res.json({ message: 'Assignment removed' });
  } catch (err: any) {
    console.error('Admin unassign error:', err);
    res.status(500).json({ error: 'Failed to remove assignment' });
  }
});

// PATCH /api/admin/users/:id/status - Activate or deactivate any account
router.patch('/users/:id/status', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const userId = parseInt(req.params.id, 10);
    if (isNaN(userId)) {
      res.status(400).json({ error: 'Invalid user ID' });
      return;
    }
    if (userId === req.user!.id) {
      res.status(400).json({ error: 'የራስዎን አካውንት ማገድ አይችሉም (You cannot deactivate your own account)' });
      return;
    }
    const user = await dataService.getUserById(userId);
    if (!user) {
      res.status(404).json({ error: 'User not found' });
      return;
    }
    const isActive = req.body.is_active !== false;
    await dataService.setUserActive(userId, isActive);
    res.json({ message: isActive ? 'Account activated' : 'Account deactivated', is_active: isActive });
  } catch (err: any) {
    console.error('Admin set status error:', err);
    res.status(500).json({ error: 'Failed to update account status' });
  }
});

// POST /api/admin/users/:id/reset-password - Set a new password (generated when none is given)
router.post('/users/:id/reset-password', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const userId = parseInt(req.params.id, 10);
    if (isNaN(userId)) {
      res.status(400).json({ error: 'Invalid user ID' });
      return;
    }
    const user = await dataService.getUserById(userId);
    if (!user) {
      res.status(404).json({ error: 'User not found' });
      return;
    }
    const custom = req.body.password ? String(req.body.password) : '';
    if (custom && custom.length < 6) {
      res.status(400).json({ error: 'የይለፍ ቃል ቢያንስ 6 ፊደል መሆን አለበት (Password must be at least 6 characters)' });
      return;
    }
    const rawPassword = custom || generateTempPassword();
    await dataService.updatePasswordHash(userId, await bcrypt.hash(rawPassword, 10));
    res.json({ message: 'Password reset', tempPassword: custom ? undefined : rawPassword });
  } catch (err: any) {
    console.error('Admin reset password error:', err);
    res.status(500).json({ error: 'Failed to reset password' });
  }
});

// GET /api/admin/holidays - List custom holidays
router.get('/holidays', async (_req: AuthRequest, res: Response): Promise<void> => {
  try {
    const holidays = await dataService.getHolidays();
    res.json({ holidays });
  } catch (err: any) {
    console.error('Admin get holidays error:', err);
    res.status(500).json({ error: 'Failed to retrieve holidays' });
  }
});

// POST /api/admin/holidays - Add or update a custom holiday
router.post('/holidays', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { name, holiday_date, calendar_type } = req.body;
    if (!name || !holiday_date || !/^\d{4}-\d{2}-\d{2}/.test(String(holiday_date))) {
      res.status(400).json({ error: 'Holiday name and valid date (YYYY-MM-DD) are required' });
      return;
    }

    const holiday = await dataService.createHoliday({
      name: String(name),
      holiday_date: String(holiday_date),
      calendar_type: calendar_type === 'gregorian' ? 'gregorian' : 'ethiopian',
      created_by: req.user?.id
    });

    res.status(201).json({
      message: 'Holiday saved successfully',
      holiday
    });
  } catch (err: any) {
    console.error('Admin create holiday error:', err);
    res.status(500).json({ error: 'Failed to save holiday' });
  }
});

// DELETE /api/admin/holidays/:id - Delete a custom holiday
router.delete('/holidays/:id', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const id = parseInt(req.params.id, 10);
    if (isNaN(id)) {
      res.status(400).json({ error: 'Invalid holiday ID' });
      return;
    }
    await dataService.deleteHoliday(id);
    res.json({ message: 'Holiday deleted successfully' });
  } catch (err: any) {
    console.error('Admin delete holiday error:', err);
    res.status(500).json({ error: 'Failed to delete holiday' });
  }
});

export default router;
