import { NextRequest, NextResponse } from 'next/server';
import { listConfigs } from '@/lib/s3';
import { requireAuth } from '@/lib/auth';

export async function GET(request: NextRequest) {
  try {
    // Verify auth with NextAuth session
    await requireAuth();

    // Get env from query params
    const searchParams = request.nextUrl.searchParams;
    const env = searchParams.get('env');

    if (env !== 'dev' && env !== 'prod') {
      return NextResponse.json(
        { error: 'Invalid environment. Must be "dev" or "prod"' },
        { status: 400 }
      );
    }

    // List configs from S3 (now includes metadata)
    const configs = await listConfigs(env);

    return NextResponse.json({ configs });
  } catch (error) {
    console.error('List configs error:', error);
    return NextResponse.json(
      { error: 'Failed to list configs' },
      { status: 500 }
    );
  }
}
