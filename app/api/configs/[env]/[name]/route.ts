import { NextRequest, NextResponse } from 'next/server';
import { getConfig, putConfig, deleteConfig } from '@/lib/s3';
import { validateConfig } from '@/lib/validation';
import { requireAuth, requireRole } from '@/lib/auth';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ env: string; name: string }> }
) {
  try {
    // Verify auth with NextAuth session
    await requireAuth();

    const { env, name } = await params;

    if (env !== 'dev' && env !== 'prod') {
      return NextResponse.json(
        { error: 'Invalid environment' },
        { status: 400 }
      );
    }

    const config = await getConfig(env, name);
    return NextResponse.json(config);
  } catch (error: any) {
    console.error('Get config error:', error);

    if (error.name === 'NoSuchKey' || error.message?.includes('not found')) {
      return NextResponse.json(
        { error: 'Config not found' },
        { status: 404 }
      );
    }

    return NextResponse.json(
      { error: 'Failed to get config' },
      { status: 500 }
    );
  }
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ env: string; name: string }> }
) {
  try {
    const { env, name } = await params;

    // Check permissions based on environment
    if (env === 'prod') {
      // Only admins can edit prod
      await requireRole(['admin']);
    } else {
      // Admins and developers can edit dev
      await requireRole(['admin', 'developer']);
    }

    if (env !== 'dev' && env !== 'prod') {
      return NextResponse.json(
        { error: 'Invalid environment' },
        { status: 400 }
      );
    }

    const body = await request.json();
    const { config, confirmProdWrite } = body;

    // Validate config
    const errors = validateConfig(config);
    if (errors.length > 0) {
      return NextResponse.json(
        { success: false, errors: errors.map(e => `${e.field}: ${e.message}`) },
        { status: 400 }
      );
    }

    // Check prod write confirmation
    if (env === 'prod' && !confirmProdWrite) {
      return NextResponse.json(
        { success: false, error: 'Production write requires confirmation' },
        { status: 403 }
      );
    }

    // Save to S3
    await putConfig(env, name, config);

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Put config error:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to save config' },
      { status: 500 }
    );
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ env: string; name: string }> }
) {
  try {
    const { env, name } = await params;

    // Only admins can delete configs
    await requireRole(['admin']);

    if (env !== 'dev' && env !== 'prod') {
      return NextResponse.json(
        { error: 'Invalid environment' },
        { status: 400 }
      );
    }

    await deleteConfig(env, name);

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Delete config error:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to delete config' },
      { status: 500 }
    );
  }
}
