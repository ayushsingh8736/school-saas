import { ApiError } from './error.js';

// Tenant scope comes only from the verified JWT (never the request body/query).
export function requireSchool(req, res, next) {
  if (!req.user?.schoolId) {
    return next(new ApiError(403, 'NO_TENANT', 'This action requires a school-scoped account'));
  }
  req.schoolId = req.user.schoolId;
  next();
}
