import { NextRequest, NextResponse } from 'next/server';
import { storage } from '@/lib/storage';

export async function POST(
  request: NextRequest,
  { params }: { params: { token: string } }
) {
  try {
    const body = await request.json();
    const { action, targetPlayerId } = body;
    const token = params.token;

    const mapping = await storage.getPlayerByToken(token);

    if (!mapping) {
      return NextResponse.json(
        { error: 'Player not found' },
        { status: 404 }
      );
    }

    const { room, player } = mapping;

    if (action === 'vote') {
      if (room.status !== 'voting') {
        return NextResponse.json(
          { error: 'Voting not started' },
          { status: 400 }
        );
      }

      if (player.votedFor) {
        return NextResponse.json(
          { error: 'Already voted' },
          { status: 400 }
        );
      }

      if (!targetPlayerId) {
        return NextResponse.json(
          { error: 'Target player required' },
          { status: 400 }
        );
      }

      await storage.castVote(room.id, player.id, targetPlayerId);

      const updatedRoom = await storage.getRoom(room.id);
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
          const result = await storage.eliminatePlayer(room.id, eliminatedId);
          if (result) {
            const aliveCount = updatedRoom.players.filter(p => p.isAlive).length;
            let gameEnded = false;
            let winner: 'undercover' | 'civilian' | null = null;

            if (result.isUndercover) {
              gameEnded = true;
              winner = 'civilian';
            } else if (aliveCount <= 3) {
              gameEnded = true;
              winner = 'undercover';
            }

            if (gameEnded) {
              await storage.endGame(room.id);
            }

            const eliminatedPlayer = updatedRoom.players.find(p => p.id === eliminatedId);

            return NextResponse.json({
              success: true,
              voteCounts,
              eliminated: {
                id: result.eliminated.id,
                nickname: eliminatedPlayer?.nickname,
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

    return NextResponse.json(
      { error: 'Invalid action' },
      { status: 400 }
    );
  } catch (error) {
    console.error('Error processing player action:', error);
    return NextResponse.json(
      { error: 'Failed to process action' },
      { status: 500 }
    );
  }
}