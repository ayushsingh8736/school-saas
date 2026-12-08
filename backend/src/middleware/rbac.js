import { can } from '../domain/catalog.js';
import { ApiError } from './error.js';

export function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user) return next(new ApiError(401, 'UNAUTHENTICATED', 'Authentication required'));
    if (!roles.includes(req.user.roleKey)) {
      return next(new ApiError(403, 'FORBIDDEN', 'Your role cannot perform this action'));
    }
    next();
  };
}

export function requirePermission(permission) {
  return (req, res, next) => {
    if (!req.user) return next(new ApiError(401, 'UNAUTHENTICATED', 'Authentication required'));
    if (!can(req.user.roleKey, permission)) {
      return next(new ApiError(403, 'FORBIDDEN', `Missing permission: ${permission}`));
    }
    next();
  };
}

export function requireAnyPermission(...permissions) {
  return (req, res, next) => {
    if (!req.user) return next(new ApiError(401, 'UNAUTHENTICATED', 'Authentication required'));
    const ok = permissions.some((p) => can(req.user.roleKey, p));
    if (!ok) return next(new ApiError(403, 'FORBIDDEN', `Missing permission: ${permissions.join(' or ')}`));
    next();
  };
}
