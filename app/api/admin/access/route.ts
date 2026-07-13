import { NextRequest, NextResponse } from 'next/server';
import { requireRole } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

interface AccessConfig {
  admins: string[];
  developers: string[];
  viewers: string[];
  allowedDomain: string;
}

// Get current access configuration
export async function GET(request: NextRequest) {
  try {
    // Only admins can view access management
    await requireRole(['admin']);

    // Read from database
    const users = await prisma.user.findMany({
      orderBy: { email: 'asc' },
    });

    const admins = users.filter((u: { role: string; email: string }) => u.role === 'admin').map((u: { email: string }) => u.email);
    const developers = users.filter((u: { role: string; email: string }) => u.role === 'developer').map((u: { email: string }) => u.email);
    const viewers = users.filter((u: { role: string; email: string }) => u.role === 'viewer').map((u: { email: string }) => u.email);
    const allowedDomain = process.env.ALLOWED_DOMAIN || '';

    const config: AccessConfig = {
      admins,
      developers,
      viewers,
      allowedDomain,
    };

    return NextResponse.json(config);
  } catch (error: any) {
    if (error.message === 'Forbidden: Insufficient permissions') {
      return NextResponse.json({ error: 'Admin access required' }, { status: 403 });
    }
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
}

// Update access configuration
export async function POST(request: NextRequest) {
  try {
    // Only admins can modify access
    await requireRole(['admin']);

    const body = await request.json();
    const { action, email, role } = body;

    if (!email || !role || !action) {
      return NextResponse.json(
        { error: 'Missing required fields' },
        { status: 400 }
      );
    }

    if (action === 'add') {
      // Add or update user in database
      await prisma.user.upsert({
        where: { email },
        update: { role },
        create: { email, role },
      });
    } else if (action === 'remove') {
      // Remove user from database
      await prisma.user.delete({
        where: { email },
      }).catch(() => {
        // User might not exist, that's okay
      });
    }

    return NextResponse.json({
      success: true,
      message: 'User access updated successfully.',
    });
  } catch (error: any) {
    console.error('Access management error:', error);
    if (error.message === 'Forbidden: Insufficient permissions') {
      return NextResponse.json({ error: 'Admin access required' }, { status: 403 });
    }
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
}
