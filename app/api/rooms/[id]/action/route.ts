import { NextRequest, NextResponse } from 'next/server';
import { storage } from '@/lib/storage';

export async function POST(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const body = await request.json();
    const { action, hostToken, playerToken, targetPlayerId } = body;

    const room = await storage.getRoom(params.id);

    if (!room) {
      return NextResponse.json(
        { error: 'Room not found' },
        { status: 404 }
      );
    }

    if (action === 'next_speaker') {
      if (!await storage.isHost(params.id, hostToken)) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
      }

      const alivePlayers = room.players.filter(p => p.isAlive);
      const currentIdx = room.currentSpeakerIndex;
      const nextIdx = (currentIdx + 1) % alivePlayers.length;

      await storage.updateRoom(params.id, {
        currentSpeakerIndex: nextIdx,
        players: room.players.map((p, i) => ({
          ...p,
          hasRevealed: i === nextIdx ? true : p.hasRevealed,
        })),
      });

      return NextResponse.json({
        success: true,
        currentSpeakerIndex: nextIdx,
        currentSpeakerId: alivePlayers[nextIdx]?.id,
      });
    }

    if (action === 'start_voting') {
      if (!await storage.isHost(params.id, hostToken)) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
      }

      await storage.startVoting(params.id);

      return NextResponse.json({ success: true });
    }

    if (action === 'vote') {
      const playerMapping = await storage.getPlayerByToken(playerToken);
      if (!playerMapping) {
        return NextResponse.json({ error: 'Player not found' }, { status: 404 });
      }

      if (room.status !== 'voting') {
        return NextResponse.json({ error: 'Voting not started' }, { status: 400 });
      }

      if (playerMapping.player.votedFor) {
        return NextResponse.json({ error: 'Already voted' }, { status: 400 });
      }

      await storage.castVote(params.id, playerMapping.player.id, targetPlayerId);

      const updatedRoom = await storage.getRoom(params.id);
      const allVoted = updatedRoom?.players.filter(p => p.isAlive).every(p => p.votedFor);

      if (allVoted && updatedRoom) {
        const voteCounts: Record<string, number> = {};
        updatedRoom.players.filter(p => p.isAlive).forEach(p => {
          if (p.votedFor) {
            voteCounts[p.votedFor] = (voteCounts[p.votedFor] || 0) + 1;
          }
        });

        let maxVotes = 0;
        let eliminatedId: string | null = null;
        let isTie = false;

        Object.entries(voteCounts).forEach(([playerId, count]) => {
          if (count > maxVotes) {
            maxVotes = count;
            eliminatedId = playerId;
            isTie = false;
          } else if (count === maxVotes) {
            isTie = true;
          }
        });

        if (eliminatedId && !isTie) {
          const result = await storage.eliminatePlayer(params.id, eliminatedId);
          if (result) {
            const alivePlayers = updatedRoom.players.filter(p => p.isAlive);
            const aliveUndercoverCount = alivePlayers.filter(p => p.isUndercover).length;
            const aliveUndercoverOriginalCount = updatedRoom.undercoverCount - (result.isUndercover ? 1 : 0);
            let gameEnded = false;
            let winner: 'undercover' | 'civilian' | null = null;

            if (aliveUndercoverCount === 0) {
              gameEnded = true;
              winner = 'civilian';
            } else if (alivePlayers.length <= aliveUndercoverOriginalCount) {
              gameEnded = true;
              winner = 'undercover';
            }

            if (gameEnded) {
              await storage.endGame(params.id);
            }

            return NextResponse.json({
              success: true,
              voteCounts,
              eliminated: {
                id: result.eliminated.id,
                nickname: result.eliminated.nickname,
                isUndercover: result.isUndercover,
              },
              gameEnded,
              winner,
            });
          }
        }

        return NextResponse.json({
          success: true,
          voteCounts,
          tie: true,
        });
      }

      return NextResponse.json({ success: true, allVoted: false });
    }

    if (action === 'end_game') {
      if (!await storage.isHost(params.id, hostToken)) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
      }

      await storage.endGame(params.id);

      return NextResponse.json({ success: true });
    }

    if (action === 'reset_game') {
      if (!await storage.isHost(params.id, hostToken)) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
      }

      await storage.resetGame(params.id);

      return NextResponse.json({ success: true });
    }

    if (action === 'allow_join') {
      if (!await storage.isHost(params.id, hostToken)) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
      }

      await storage.allowJoin(params.id);

      return NextResponse.json({ success: true });
    }

    return NextResponse.json(
      { error: 'Invalid action' },
      { status: 400 }
    );
  } catch (error) {
    console.error('Error processing action:', error);
    return NextResponse.json(
      { error: 'Failed to process action' },
      { status: 500 }
    );
  }
}