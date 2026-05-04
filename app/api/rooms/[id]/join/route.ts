import { NextRequest, NextResponse } from 'next/server';
import { storage } from '@/lib/storage';

export async function POST(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const body = await request.json();
    const { nickname } = body;

    if (!nickname || nickname.trim().length === 0) {
      return NextResponse.json(
        { error: 'Nickname is required' },
        { status: 400 }
      );
    }

    const room = await storage.getRoom(params.id);

    if (!room) {
      return NextResponse.json(
        { error: 'Room not found' },
        { status: 404 }
      );
    }

    if (room.status !== 'waiting') {
      return NextResponse.json(
        { error: 'Game already started' },
        { status: 400 }
      );
    }

    if (room.players.length >= room.playerCount) {
      return NextResponse.json(
        { error: 'Room is full' },
        { status: 400 }
      );
    }

    const existingPlayer = room.players.find(p => p.nickname === nickname.trim());
    let finalNickname = nickname.trim();
    
    // 如果昵称已被使用，自动添加随机后缀避免冲突
    if (existingPlayer) {
      const randomSuffix = Math.floor(Math.random() * 1000).toString().slice(-3);
      finalNickname = `${nickname.trim()}${randomSuffix}`;
    }

    const player = await storage.addPlayer(params.id, finalNickname);

    console.log('Player created with token:', player?.token);

    if (!player) {
      return NextResponse.json(
        { error: 'Failed to join room' },
        { status: 500 }
      );
    }

    return NextResponse.json({
      playerToken: player.token,
      playerId: player.id,
      nickname: player.nickname,
    });
  } catch (error) {
    console.error('Error joining room:', error);
    return NextResponse.json(
      { error: 'Failed to join room' },
      { status: 500 }
    );
  }
}