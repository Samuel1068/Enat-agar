import { Request, Response, NextFunction } from 'express';
import { verifyJwt, JwtPayload } from '../utils/jwt.js';
import { dataService } from '../dataService.js';

export const JWT_SECRET = process.env.JWT_SECRET || 'enatagar_secret_maternal_jwt_2025_secure';

export interface AuthRequest extends Request {
  user?: JwtPayload;
}

export async function authenticateToken(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1]; // Bearer TOKEN

  if (!token) {
    res.status(401).json({ error: 'Access token required. Please log in.' });
    return;
  }

  let decoded: JwtPayload;
  try {
    decoded = verifyJwt(token, JWT_SECRET);
  } catch (err: any) {
    res.status(403).json({ error: 'Invalid or expired token.' });
    return;
  }

  // Deactivated accounts lose access immediately, even with a token issued earlier.
  try {
    const user = await dataService.getUserById(decoded.id);
    if (!user || user.is_active === false) {
      res.status(403).json({ error: 'ይህ አካውንት ታግዷል (This account has been deactivated).' });
      return;
    }
  } catch (err: any) {
    console.warn('Auth active-check skipped:', err.message);
  }

  req.user = decoded;
  next();
}

export function requireRole(...roles: string[]) {
  return (req: AuthRequest, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ error: 'Authentication required' });
      return;
    }

    if (!roles.includes(req.user.role)) {
      res.status(403).json({ 
        error: `Access denied. Requires one of the following roles: ${roles.join(', ')}` 
      });
      return;
    }

    next();
  };
}
