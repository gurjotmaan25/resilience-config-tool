// Role-Based Access Control

export type UserRole = 'admin' | 'developer' | 'viewer';

export function canEditDev(role: UserRole): boolean {
  return role === 'admin' || role === 'developer';
}

export function canEditProd(role: UserRole): boolean {
  return role === 'admin';
}

export function canDelete(role: UserRole): boolean {
  return role === 'admin';
}

export function canCreate(role: UserRole): boolean {
  return role === 'admin' || role === 'developer';
}

export function getRoleBadgeColor(role: UserRole): string {
  switch (role) {
    case 'admin':
      return 'bg-purple-100 text-purple-700';
    case 'developer':
      return 'bg-blue-100 text-blue-700';
    case 'viewer':
      return 'bg-gray-100 text-gray-700';
  }
}

export function getRoleDisplayName(role: UserRole): string {
  switch (role) {
    case 'admin':
      return 'Admin';
    case 'developer':
      return 'Developer';
    case 'viewer':
      return 'Viewer';
  }
}
