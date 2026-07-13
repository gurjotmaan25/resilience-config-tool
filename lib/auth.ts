import { getServerSession } from 'next-auth';
import { authOptions } from '@/app/api/auth/[...nextauth]/route';
import { prisma } from './prisma';

export async function getSession() {
  return await getServerSession(authOptions);
}

export async function requireAuth() {
  const session = await getSession();

  if (!session || !session.user) {
    throw new Error('Unauthorized');
  }

  return session;
}

export async function requireRole(allowedRoles: string[]) {
  const session = await requireAuth();

  if (!allowedRoles.includes(session.user.role)) {
    throw new Error('Forbidden: Insufficient permissions');
  }

  return session;
}

// Get user role from database
export async function getUserRole(email: string): Promise<'admin' | 'developer' | 'viewer'> {
  try {
    // Check database first
    const user = await prisma.user.findUnique({
      where: { email },
    });

    if (user && user.role) {
      return user.role as 'admin' | 'developer' | 'viewer';
    }

    // Fallback: if email is from allowed domain, give developer access
    const allowedDomain = process.env.ALLOWED_DOMAIN;
    if (allowedDomain && email.endsWith(`@${allowedDomain}`)) {
      // Auto-create user with developer role
      const newUser = await prisma.user.create({
        data: {
          email,
          role: 'developer',
        },
      });
      return newUser.role as 'admin' | 'developer' | 'viewer';
    }

    // Default to viewer
    return 'viewer';
  } catch (error) {
    console.error('Error getting user role:', error);
    // Fallback to env vars if database fails
    const admins = process.env.ADMINS?.split(',').map(e => e.trim()) || [];
    if (admins.includes(email)) return 'admin';

    const allowedDomain = process.env.ALLOWED_DOMAIN;
    if (allowedDomain && email.endsWith(`@${allowedDomain}`)) {
      return 'developer';
    }

    return 'viewer';
  }
}
