export function homePathFor(role: string | undefined) {
  return role === 'ADMIN' ? '/dashboard' : '/orders';
}

export function canAccessRoute(role: string | undefined, allowedRoles: readonly string[]) {
  return !!role && allowedRoles.includes(role);
}
