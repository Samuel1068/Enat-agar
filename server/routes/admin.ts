import { Router, Response } from 'express';
import bcrypt from 'bcryptjs';
import { dataService } from '../dataService.js';
import { authenticateToken, requireRole, AuthRequest } from '../middleware/auth.js';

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

    if (!phone || !password || !name) {
      res.status(400).json({ error: 'Phone, password, and name are required' });
      return;
    }

    const cleanPhone = phone.trim();
    const existing = await dataService.getUserByPhone(cleanPhone);
    if (existing) {
      res.status(400).json({ error: 'This phone number is already registered' });
      return;
    }

    const password_hash = await bcrypt.hash(password, 10);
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
      }
    });
  } catch (err: any) {
    console.error('Admin create clinician error:', err);
    res.status(500).json({ error: 'Failed to create clinician account' });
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
