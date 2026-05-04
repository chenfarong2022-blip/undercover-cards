'use client';

import { useState, useEffect } from 'react';
import { useRouter, useParams } from 'next/navigation';

export default function JoinPage() {
  const router = useRouter();
  const params = useParams();
  const roomId = params.roomId as string;

  const [isJoining, setIsJoining] = useState(false);
  const [error, setError] = useState('');
  const [roomInfo, setRoomInfo] = useState<any>(null);
  const [joiningPlayerNumber, setJoiningPlayerNumber] = useState<number | null>(null);

  useEffect(() => {
    if (!roomId) return;

    const fetchRoom = async () => {
      try {
        const res = await fetch(`/undercover/api/rooms/${roomId}?t=${Date.now()}`);
        if (res.ok) {
          const data = await res.json();
          setRoomInfo(data);
        } else {
          setError('房间不存在');
        }
      } catch (err) {
        setError('无法连接服务器');
      }
    };

    fetchRoom();
  }, [roomId]);

  const handleJoin = async () => {
    if (isJoining) return;
    setIsJoining(true);
    setError('');

    try {
      const res = await fetch(`/undercover/api/rooms/${roomId}/join`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ nickname: `玩家${(roomInfo?.players?.length || 0) + 1}` }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || '加入房间失败');
      }

      setJoiningPlayerNumber((roomInfo?.players?.length || 0) + 1);
      localStorage.setItem('playerToken', data.playerToken);
      localStorage.setItem('playerId', data.playerId);
      router.push(`/play/${data.playerToken}`);
    } catch (err: any) {
      setError(err.message);
      setIsJoining(false);
    }
  };

  return (
    <main className="min-h-screen flex flex-col items-center justify-center p-4 bg-gradient-to-br from-green-50 to-emerald-100">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <h1 className="text-4xl font-bold text-emerald-600 mb-2">加入游戏 / Join Game</h1>
          <p className="text-gray-600">房间号 / Room: <span className="font-mono font-bold text-xl">{roomId}</span></p>
          {roomInfo && (
            <p className="text-sm text-gray-500 mt-1">
              当前玩家 / Players: {roomInfo.players?.length || 0} / {roomInfo.playerCount}
            </p>
          )}
        </div>

        <div className="bg-white rounded-2xl shadow-xl p-8 text-center">
          {error && (
            <div className="bg-red-50 text-red-600 px-4 py-3 rounded-xl mb-4 text-sm">
              {error}
            </div>
          )}

          {roomInfo?.status !== 'waiting' && (
            <div className="bg-yellow-50 text-yellow-700 px-4 py-3 rounded-xl mb-4 text-sm">
              游戏已经开始，无法加入 / Game already started, cannot join
            </div>
          )}

          {roomInfo?.status === 'waiting' && (
            <>
              <p className="text-gray-600 mb-6">
                点击下方按钮直接加入游戏<br/>
                <span className="text-sm">Tap to join / System will assign your number</span>
              </p>
              <button
                onClick={handleJoin}
                disabled={isJoining}
                className="w-full py-4 px-6 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold rounded-xl transition-colors disabled:opacity-50 disabled:cursor-not-allowed text-lg"
              >
                {isJoining ? '加入中... / Joining...' : '加入游戏 / Join Game'}
              </button>
            </>
          )}
        </div>
      </div>
    </main>
  );
}
