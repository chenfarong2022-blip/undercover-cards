'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

export default function Home() {
  const router = useRouter();
  const [mode, setMode] = useState<'create' | 'join' | null>(null);
  const [nickname, setNickname] = useState('');
  const [roomId, setRoomId] = useState('');
  const [playerCount, setPlayerCount] = useState(6);
  const [isCreating, setIsCreating] = useState(false);
  const [isJoining, setIsJoining] = useState(false);
  const [error, setError] = useState('');

  const handleCreateRoom = async () => {
    if (isCreating) return;
    setIsCreating(true);
    setError('');

    try {
      const res = await fetch('/undercover/api/rooms', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ playerCount }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || '创建房间失败');
      }

      localStorage.setItem('hostToken', data.hostToken);
      router.push(`/host/${data.roomId}`);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setIsCreating(false);
    }
  };

  const handleJoinRoom = async () => {
    if (!nickname.trim() || !roomId.trim()) {
      setError('请输入昵称和房间号');
      return;
    }

    if (isJoining) return;
    setIsJoining(true);
    setError('');

    try {
      const res = await fetch(`/undercover/api/rooms/${roomId.toUpperCase()}/join`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ nickname: nickname.trim() }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || '加入房间失败');
      }

      localStorage.setItem('playerToken', data.playerToken);
      localStorage.setItem('playerId', data.playerId);
      router.push(`/play/${data.playerToken}`);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setIsJoining(false);
    }
  };

  return (
    <main className="min-h-screen flex flex-col items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <h1 className="text-4xl font-bold text-indigo-600 mb-2">谁是卧底</h1>
          <p className="text-gray-600">发牌助手</p>
        </div>

        <div className="bg-white rounded-2xl shadow-xl p-8">
          {!mode && (
            <div className="space-y-4">
              <button
                onClick={() => setMode('create')}
                className="w-full py-4 px-6 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold rounded-xl transition-colors text-lg"
              >
                创建房间
              </button>
              <button
                onClick={() => setMode('join')}
                className="w-full py-4 px-6 bg-white hover:bg-gray-50 text-indigo-600 font-semibold rounded-xl border-2 border-indigo-600 transition-colors text-lg"
              >
                加入游戏
              </button>
            </div>
          )}

          {mode === 'create' && (
            <div className="space-y-6">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  游戏人数
                </label>
                <input
                  type="number"
                  min={3}
                  max={20}
                  value={playerCount}
                  onChange={(e) => setPlayerCount(parseInt(e.target.value) || 6)}
                  className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:border-transparent text-lg"
                />
                <p className="text-sm text-gray-500 mt-1">3-20人</p>
              </div>

              {error && (
                <p className="text-red-500 text-sm">{error}</p>
              )}

              <div className="flex gap-3">
                <button
                  onClick={() => setMode(null)}
                  className="flex-1 py-3 px-4 bg-gray-100 hover:bg-gray-200 text-gray-700 font-medium rounded-xl transition-colors"
                >
                  返回
                </button>
                <button
                  onClick={handleCreateRoom}
                  disabled={isCreating}
                  className="flex-1 py-3 px-4 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold rounded-xl transition-colors disabled:opacity-50"
                >
                  {isCreating ? '创建中...' : '创建房间'}
                </button>
              </div>
            </div>
          )}

          {mode === 'join' && (
            <div className="space-y-6">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  房间号
                </label>
                <input
                  type="text"
                  value={roomId}
                  onChange={(e) => setRoomId(e.target.value.toUpperCase())}
                  placeholder="输入房间号"
                  maxLength={6}
                  className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:border-transparent text-lg uppercase tracking-wider text-center font-mono"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  你的昵称
                </label>
                <input
                  type="text"
                  value={nickname}
                  onChange={(e) => setNickname(e.target.value)}
                  placeholder="输入昵称"
                  maxLength={10}
                  className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:border-transparent text-lg"
                />
              </div>

              {error && (
                <p className="text-red-500 text-sm">{error}</p>
              )}

              <div className="flex gap-3">
                <button
                  onClick={() => setMode(null)}
                  className="flex-1 py-3 px-4 bg-gray-100 hover:bg-gray-200 text-gray-700 font-medium rounded-xl transition-colors"
                >
                  返回
                </button>
                <button
                  onClick={handleJoinRoom}
                  disabled={isJoining}
                  className="flex-1 py-3 px-4 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold rounded-xl transition-colors disabled:opacity-50"
                >
                  {isJoining ? '加入中...' : '加入游戏'}
                </button>
              </div>
            </div>
          )}
        </div>

        <p className="text-center text-gray-500 text-sm mt-6">
          主持人创建房间后，玩家扫码即可加入
        </p>
      </div>
    </main>
  );
}