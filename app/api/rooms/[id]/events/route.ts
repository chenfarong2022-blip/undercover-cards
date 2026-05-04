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

  const encoder = new TextEncoder();
  let lastUpdate = room.createdAt;

  const stream = new ReadableStream({
    async start(controller) {
      const sendEvent = (data: any) => {
        controller.enqueue(encoder.encode(`data: ${JSON.stringify(data)}\n\n`));
      };

      sendEvent({
        type: 'connected',
        roomId: params.id,
        status: room.status,
        players: room.players.map(p => ({
          id: p.id,
          nickname: p.nickname,
          isAlive: p.isAlive,
        })),
      });

      const pollRoom = async () => {
        const currentRoom = await storage.getRoom(params.id);
        if (!currentRoom) {
          sendEvent({ type: 'room_closed' });
          return false;
        }

        if (currentRoom.status === 'playing' || currentRoom.status === 'voting' || currentRoom.status === 'ended') {
          sendEvent({
            type: 'update',
            status: currentRoom.status,
            players: currentRoom.players.map(p => ({
              id: p.id,
              nickname: p.nickname,
              isAlive: p.isAlive,
              isUndercover: currentRoom.status === 'ended' ? p.isUndercover : undefined,
            })),
            currentSpeakerIndex: currentRoom.currentSpeakerIndex,
            civilianWord: currentRoom.civilianWord,
            civilianPinyin: currentRoom.civilianPinyin,
            undercoverWords: currentRoom.undercoverWords,
            undercoverPinyins: currentRoom.undercoverPinyins,
            undercoverCount: currentRoom.undercoverCount,
          });
        } else {
          sendEvent({
            type: 'update',
            status: currentRoom.status,
            players: currentRoom.players.map(p => ({
              id: p.id,
              nickname: p.nickname,
              isAlive: p.isAlive,
            })),
          });
        }

        return true;
      };

      await pollRoom();

      const interval = setInterval(async () => {
        const currentRoom = await storage.getRoom(params.id);
        if (!currentRoom) {
          clearInterval(interval);
          controller.close();
          return;
        }

        if (currentRoom.createdAt > lastUpdate) {
          lastUpdate = currentRoom.createdAt;
        }

        const alivePlayers = currentRoom.players.filter(p => p.isAlive);
        const currentSpeaker = alivePlayers[currentRoom.currentSpeakerIndex];

        const hasPlayerUpdate = currentRoom.players.some((p, i) => {
          const oldPlayer = room.players[i];
          return oldPlayer && (
            p.isAlive !== oldPlayer.isAlive ||
            p.hasRevealed !== oldPlayer.hasRevealed ||
            p.votedFor !== oldPlayer.votedFor
          );
        });

        if (hasPlayerUpdate || currentRoom.status !== room.status) {
          const updated = await pollRoom();
          if (!updated) {
            clearInterval(interval);
          }
        }

        room.status = currentRoom.status;
        room.players = currentRoom.players;
        room.currentSpeakerIndex = currentRoom.currentSpeakerIndex;
      }, 1000);

      request.signal.addEventListener('abort', () => {
        clearInterval(interval);
        controller.close();
      });
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      'Connection': 'keep-alive',
    },
  });
}