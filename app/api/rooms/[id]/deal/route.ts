import { NextRequest, NextResponse } from 'next/server';
import { storage } from '@/lib/storage';
import { getRandomWordPair } from '@/lib/words';
import { getWordPairPinyin } from '@/lib/pinyin';

export async function POST(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const body = await request.json();
    const { hostToken, civilianWord, undercoverWords, useRandom, undercoverCount } = body;

    if (!await storage.isHost(params.id, hostToken)) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      );
    }

    const room = await storage.getRoom(params.id);

    if (!room) {
      return NextResponse.json(
        { error: 'Room not found' },
        { status: 404 }
      );
    }

    if (room.players.length < 2) {
      return NextResponse.json(
        { error: 'Need at least 2 players to start' },
        { status: 400 }
      );
    }

    const actualUndercoverCount = Math.min(undercoverCount || 1, Math.floor(room.players.length / 2));
    let civilian = '';
    let civilianPy = '';
    let undercoverList: string[] = [];
    let undercoverPyList: string[] = [];

    if (useRandom) {
      for (let i = 0; i < actualUndercoverCount; i++) {
        const wordPair = getRandomWordPair();
        civilian = wordPair.civilian;
        civilianPy = wordPair.civilianPinyin;
        undercoverList.push(wordPair.undercover);
        undercoverPyList.push(wordPair.undercoverPinyin);
      }
    } else {
      if (!civilianWord || !undercoverWords || undercoverWords.length === 0) {
        return NextResponse.json(
          { error: 'Custom words require civilian and undercover words' },
          { status: 400 }
        );
      }
      civilian = civilianWord;
      civilianPy = getWordPairPinyin(civilianWord, '').civilianPinyin;
      
      for (const uw of undercoverWords) {
        undercoverList.push(uw);
        undercoverPyList.push(getWordPairPinyin('', uw).undercoverPinyin);
      }
    }

    const updatedRoom = await storage.dealWords(
      params.id,
      civilian,
      civilianPy,
      undercoverList,
      undercoverPyList,
      actualUndercoverCount
    );

    return NextResponse.json({
      success: true,
      civilianWord: updatedRoom?.civilianWord,
      civilianPinyin: updatedRoom?.civilianPinyin,
      undercoverWords: updatedRoom?.undercoverWords,
      undercoverPinyins: updatedRoom?.undercoverPinyins,
      undercoverCount: updatedRoom?.undercoverCount,
      players: updatedRoom?.players.map(p => ({
        id: p.id,
        token: p.token,
        nickname: p.nickname,
        isUndercover: p.isUndercover,
        word: p.word,
        pinyin: p.pinyin,
      })),
    });
  } catch (error) {
    console.error('Error dealing words:', error);
    return NextResponse.json(
      { error: 'Failed to deal words' },
      { status: 500 }
    );
  }
}
