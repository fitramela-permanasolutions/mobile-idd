import { User } from '../types';

const ADMIN_ROLE_REGEX = /(super\s*[-_]*\s*(duper\s*[-_]*\s*)?admin|administrator|\badmin\b)/i;

/**
 * Case-insensitive Role-Based Access Control (RBAC) check on the mobile client.
 * Handles variations such as:
 * - 'superadmin', 'SuperAdmin', 'SUPERADMIN', 'super admin', 'superduperadmin'
 * - 'admin', 'Admin', 'ADMIN', 'Admin Aplikasi', 'administrator'
 * - or boolean/numeric flag `is_admin`
 */
export function isAdminOrSuperAdmin(user?: Partial<User> | null): boolean {
  if (!user) return false;

  if (user.is_admin === true || (user.is_admin as any) === 1 || (user.is_admin as any) === '1') {
    return true;
  }

  const candidates = [user.role_title, user.role, user.user_type]
    .filter((val): val is string => typeof val === 'string' && val.trim().length > 0)
    .map((val) => val.trim());

  if (candidates.some((c) => ADMIN_ROLE_REGEX.test(c))) {
    return true;
  }

  if (
    (!user.user_type || String(user.user_type).toLowerCase() === 'staff') &&
    typeof user.job_title === 'string' &&
    ADMIN_ROLE_REGEX.test(user.job_title.trim())
  ) {
    return true;
  }

  return false;
}

export function getUserRoleLabel(user?: Partial<User> | null): string {
  if (!user) return 'Staff';
  if (typeof user.role_title === 'string' && user.role_title.trim()) {
    return user.role_title.trim();
  }
  if (typeof user.role === 'string' && user.role.trim()) {
    return user.role.trim();
  }
  if (isAdminOrSuperAdmin(user)) {
    return 'Admin';
  }
  if (String(user.user_type || '').toLowerCase() === 'client') {
    return 'Client';
  }
  return user.job_title?.trim() || 'Staff';
}

const CLIENT_ROLE_REGEX = /client/i;

export function isClientRole(user?: Partial<User> | null): boolean {
  if (!user) return false;
  if (isAdminOrSuperAdmin(user)) return false;

  const candidates = [user.role_title, user.role, user.user_type]
    .filter((val): val is string => typeof val === 'string' && val.trim().length > 0)
    .map((val) => val.trim());

  return candidates.some((c) => CLIENT_ROLE_REGEX.test(c));
}

export function isPicRole(user?: Partial<User> | null): boolean {
  if (!user) return false;
  if (isAdminOrSuperAdmin(user)) return true;

  const candidates = [user.role_title, user.role, user.job_title]
    .filter((val): val is string => typeof val === 'string' && val.trim().length > 0)
    .map((val) => val.trim());

  return candidates.some((c) => c.toLowerCase().includes('pic'));
}

export function canWriteInProject(user?: Partial<User> | null): boolean {
  if (!user) return false;
  return !isClientRole(user);
}

export function canManageChecklistItem(user?: Partial<User> | null): boolean {
  if (!user) return false;
  return isAdminOrSuperAdmin(user) || isPicRole(user);
}
