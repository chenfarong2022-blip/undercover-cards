import { NextRequest, NextResponse } from 'next/server';
import { storage } from '@/lib/storage';

export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  const room = await storage.getRoom(params.id);

  if (!room) {
    return NextResponse.json(
      { error: 'Room not found' },
      { status: 404 }
    );
  }

  const showWords = room.status === 'playing' || room.status === 'voting' || room.status === 'ended';
  
  const response = NextResponse.json({
    id: room.id,
    playerCount: room.playerCount,
    players: room.players.map(p => ({
      id: p.id,
      number: p.number,
      nickname: p.nickname,
      isAlive: p.isAlive,
      isUndercover: showWords ? p.isUndercover : undefined,
      word: showWords ? (p.word || (p.isUndercover ? room.undercoverWords[room.undercoverIndices.indexOf(room.players.indexOf(p))] : room.civilianWord)) : undefined,
      pinyin: showWords ? (p.pinyin || (p.isUndercover ? room.undercoverPinyins[room.undercoverIndices.indexOf(room.players.indexOf(p))] : room.civilianPinyin)) : undefined,
    })),
    status: room.status,
    civilianWord: showWords ? room.civilianWord : undefined,
    civilianPinyin: showWords ? room.civilianPinyin : undefined,
    undercoverWords: showWords ? room.undercoverWords : undefined,
    undercoverPinyins: showWords ? room.undercoverPinyins : undefined,
    undercoverCount: room.undercoverCount,
    currentRound: room.currentRound,
    currentSpeakerIndex: room.currentSpeakerIndex,
  });

  response.headers.set('Cache-Control', 'no-store, no-cache, must-revalidate');
  response.headers.set('Pragma', 'no-cache');

  return response;
}