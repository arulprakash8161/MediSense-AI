import { env } from '../config/env.js';

/**
 * Extracts user identity & role from mock Bearer token or headers.
 * In production, replace with Supabase JWT verification.
 */
export function attachAuthContext(req, _res, next) {
  const authHeader = req.headers.authorization || '';
  let role = req.headers['x-user-role'] || null;
  let userId = req.headers['x-user-id'] || null;

  if (authHeader.startsWith('Bearer mock-token-') && env.allowMockAuth) {
    const rest = authHeader.replace('Bearer mock-token-', '');
    const firstDash = rest.indexOf('-');
    if (firstDash > 0) {
      role = rest.slice(0, firstDash);
      userId = rest.slice(firstDash + 1);
    }
  }

  req.authUser = userId && role ? { id: userId, role } : null;
  next();
}

export function requireRole(...allowedRoles) {
  return (req, res, next) => {
    if (!req.authUser) {
      return res.status(401).json({
        error: 'Authentication required.',
      });
    }
    if (!allowedRoles.includes(req.authUser.role)) {
      return res.status(403).json({
        error: `Forbidden: requires role ${allowedRoles.join(' or ')}.`,
      });
    }
    return next();
  };
}
