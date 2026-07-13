import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth';

export async function GET(request: NextRequest) {
  try {
    // Verify auth with NextAuth session
    await requireAuth();

    const apiKey = process.env.PORTKEY_API_KEY;
    const virtualKey = process.env.PORTKEY_VIRTUAL_KEY;

    if (!apiKey) {
      return NextResponse.json(
        { error: 'Portkey API key not configured' },
        { status: 500 }
      );
    }

    // Fetch prompts from Portkey
    const response = await fetch('https://api.portkey.ai/v1/prompts', {
      method: 'GET',
      headers: {
        'x-portkey-api-key': apiKey,
        'Content-Type': 'application/json',
      },
    });

    if (!response.ok) {
      throw new Error(`Portkey API error: ${response.status}`);
    }

    const data = await response.json();

    // Log first prompt to see structure
    if (data.data && data.data.length > 0) {
      console.log('Sample Portkey prompt:', JSON.stringify(data.data[0], null, 2));
    }

    // Transform to our format
    // Try multiple possible fields for the prompt ID
    const prompts = data.data?.map((prompt: any) => ({
      id: prompt.prompt_id || prompt.promptId || prompt.slug || prompt.id,
      name: prompt.name || prompt.title || 'Unnamed',
      description: prompt.description || '',
      createdAt: prompt.created_at || prompt.createdAt,
    })) || [];

    return NextResponse.json({ prompts });
  } catch (error: any) {
    console.error('Fetch prompts error:', error);
    return NextResponse.json(
      { error: error.message || 'Failed to fetch prompts' },
      { status: 500 }
    );
  }
}
