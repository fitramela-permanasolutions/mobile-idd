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
  return isAdminOrSuperAdmin(user) || isPicRole(user) || isKabidRole(user) || isKabagRole(user);
}

// ===== IDD / NAPINDO 7-Role Hierarchy =====
export type IddRoleCategory =
  | 'super_admin'
  | 'admin_aplikasi'
  | 'pimpinan_khusus'
  | 'pimpinan'
  | 'kabid'
  | 'kabag'
  | 'anggota';

function getRoleCandidates(user?: Partial<User> | null): string[] {
  if (!user) return [];
  return [user.role_title, user.role, user.job_title, user.user_type]
    .filter((v): v is string => typeof v === 'string' && v.trim().length > 0)
    .map((v) => v.trim().toLowerCase());
}

export function isSuperAdminRole(user?: Partial<User> | null): boolean {
  if (!user) return false;
  if (user.is_admin === true || (user.is_admin as any) === 1 || (user.is_admin as any) === '1') {
    return true;
  }
  const c = getRoleCandidates(user);
  return c.some((s) => /super\s*[-_]*\s*admin|napindo/i.test(s));
}

export function isPimpinanKhusus(user?: Partial<User> | null): boolean {
  if (!user) return false;
  const c = getRoleCandidates(user);
  return c.some(
    (s) =>
      (s.includes('pimpinan') && s.includes('kabid')) ||
      s.includes('wakil 2') ||
      s.includes('wakil secretariat 2') ||
      s.includes('wakil sekretariat 2')
  );
}

export function isPimpinanRole(user?: Partial<User> | null): boolean {
  if (!user) return false;
  if (isPimpinanKhusus(user)) return true;
  const c = getRoleCandidates(user);
  return c.some(
    (s) =>
      s.includes('pimpinan') ||
      s.includes('dg pothan') ||
      s.includes('kepala secretariat') ||
      s.includes('kepala sekretariat') ||
      s.includes('wakil secretariat') ||
      s.includes('wakil sekretariat')
  );
}

export function isKabidRole(user?: Partial<User> | null): boolean {
  if (!user) return false;
  const c = getRoleCandidates(user);
  return c.some((s) => /\bkabid\b|kepala\s+bidang/i.test(s));
}

export function isKabagRole(user?: Partial<User> | null): boolean {
  if (!user) return false;
  const c = getRoleCandidates(user);
  return c.some((s) => /\bkabag\b|kepala\s+bagian/i.test(s));
}

export function getIddRoleCategory(user?: Partial<User> | null): IddRoleCategory {
  if (!user) return 'anggota';
  if (isSuperAdminRole(user)) return 'super_admin';
  if (isAdminOrSuperAdmin(user)) return 'admin_aplikasi';
  if (isPimpinanKhusus(user)) return 'pimpinan_khusus';
  if (isPimpinanRole(user)) return 'pimpinan';
  if (isKabidRole(user)) return 'kabid';
  if (isKabagRole(user)) return 'kabag';
  return 'anggota';
}

export function canViewExecutiveDashboard(user?: Partial<User> | null): boolean {
  const cat = getIddRoleCategory(user);
  return (
    cat === 'super_admin' ||
    cat === 'admin_aplikasi' ||
    cat === 'pimpinan_khusus' ||
    cat === 'pimpinan' ||
    cat === 'kabid'
  );
}

export function canManageUsersOrRoles(user?: Partial<User> | null): boolean {
  const cat = getIddRoleCategory(user);
  return (
    cat === 'super_admin' ||
    cat === 'admin_aplikasi' ||
    cat === 'kabid' ||
    cat === 'kabag'
  );
}

export function canManageAgendaDecisions(user?: Partial<User> | null): boolean {
  const cat = getIddRoleCategory(user);
  return (
    cat === 'super_admin' ||
    cat === 'admin_aplikasi' ||
    cat === 'pimpinan_khusus' ||
    cat === 'pimpinan'
  );
}
