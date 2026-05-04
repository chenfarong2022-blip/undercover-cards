import { NextRequest, NextResponse } from 'next/server';
import { storage, generateToken } from '@/lib/storage';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { playerCount } = body;

    if (!playerCount || playerCount < 3 || playerCount > 20) {
      return NextResponse.json(
        { error: 'Player count must be between 3 and 20' },
        { status: 400 }
      );
    }

    const hostToken = generateToken();
    const room = await storage.createRoom(hostToken, playerCount);

    return NextResponse.json({
      roomId: room.id,
      hostToken,
    });
  } catch (error) {
    console.error('Error creating room:', error);
    return NextResponse.json(
      { error: 'Failed to create room' },
      { status: 500 }
    );
  }
}