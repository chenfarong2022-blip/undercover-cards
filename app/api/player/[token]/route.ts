import { NextRequest, NextResponse } from 'next/server';
import { storage } from '@/lib/storage';

export async function GET(
  request: NextRequest,
  { params }: { params: { token: string } }
) {
  const token = params.token;

  if (!token) {
    return NextResponse.json(
      { error: 'Token is required' },
      { status: 400 }
    );
  }

  const mapping = await storage.getPlayerByToken(token);

  if (!mapping) {
    return NextResponse.json(
      { error: 'Player not found' },
      { status: 404 }
    );
  }

  const room = mapping.room;
  const player = mapping.player;

  const alivePlayers = room.players.filter(p => p.isAlive);

  const showWords = room.status === 'playing' || room.status === 'voting' || room.status === 'ended';
  
  return NextResponse.json({
    id: player.id,
    number: player.number,
    isUndercover: showWords ? player.isUndercover : undefined,
    isAlive: player.isAlive,
    hasVoted: !!player.votedFor,
    word: showWords ? player.word : undefined,
    pinyin: showWords ? player.pinyin : undefined,
    status: room.status,
    currentSpeakerIndex: room.currentSpeakerIndex,
    roomId: room.id,
    civilianWord: showWords ? room.civilianWord : undefined,
    civilianPinyin: showWords ? room.civilianPinyin : undefined,
    undercoverWords: showWords ? room.undercoverWords : undefined,
    undercoverPinyins: showWords ? room.undercoverPinyins : undefined,
    undercoverCount: room.undercoverCount,
    alivePlayers: alivePlayers.map(p => ({ id: p.id, number: p.number })),
  });
}