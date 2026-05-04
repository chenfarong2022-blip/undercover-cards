import { NextRequest, NextResponse } from 'next/server';
import { storage } from '@/lib/storage';

export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  const token = request.headers.get('x-player-token');

  if (!token) {
    return NextResponse.json(
      { error: 'Player token required' },
      { status: 401 }
    );
  }

  const mapping = await storage.getPlayerByToken(token);

  if (!mapping || mapping.room.id !== params.id) {
    return NextResponse.json(
      { error: 'Player not found in this room' },
      { status: 404 }
    );
  }

  const room = mapping.room;
  const player = mapping.player;

  const showWords = room.status === 'playing' || room.status === 'voting' || room.status === 'ended';
  
  return NextResponse.json({
    id: player.id,
    nickname: player.nickname,
    number: player.number,
    isUndercover: showWords ? player.isUndercover : undefined,
    isAlive: player.isAlive,
    word: showWords ? player.word : undefined,
    pinyin: showWords ? player.pinyin : undefined,
    status: room.status,
    currentSpeakerIndex: room.currentSpeakerIndex,
    alivePlayers: room.players.filter(p => p.isAlive).map(p => ({ id: p.id, number: p.number })),
  });
}