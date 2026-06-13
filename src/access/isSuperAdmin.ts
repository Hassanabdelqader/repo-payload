import type { User } from '@payload-types'

/**
 * True when the user holds the global `super-admin` role (the platform / global
 * admin who can manage every tenant).
 */
export const isSuperAdmin = (user: Pick<User, 'roles'> | null | undefined): boolean => {
  if (!user) {
    return false
  }
  return Boolean(user.roles?.includes('super-admin'))
}
