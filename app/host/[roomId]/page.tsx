'use client';

import { useState, useEffect, useCallback } from 'react';
import { useRouter, useParams } from 'next/navigation';
import QRCode from 'qrcode';

interface Player {
  id: string;
  number: number;
  nickname: string;
  isAlive: boolean;
  isUndercover?: boolean;
  word?: string;
  pinyin?: string;
}

interface RoomData {
  id: string;
  playerCount: number;
  players: Player[];
  status: string;
  civilianWord?: string;
  civilianPinyin?: string;
  undercoverWords?: string[];
  undercoverPinyins?: string[];
  undercoverCount?: number;
  currentRound?: number;
  currentSpeakerIndex?: number;
}

export default function HostPage() {
  const router = useRouter();
  const params = useParams();
  const roomId = params.roomId as string;

  const [hostToken, setHostToken] = useState<string | null>(null);
  const [room, setRoom] = useState<RoomData | null>(null);
  const [qrCodeUrl, setQrCodeUrl] = useState<string>('');
  const [useCustomWords, setUseCustomWords] = useState(false);
  const [civilianWord, setCivilianWord] = useState('');
  const [undercoverCount, setUndercoverCount] = useState(1);
  const [undercoverWords, setUndercoverWords] = useState<string[]>(['']);
  const [isDealing, setIsDealing] = useState(false);
  const [error, setError] = useState('');
  const [gameResult, setGameResult] = useState<{ winner: string; undercover: string } | null>(null);

  useEffect(() => {
    const token = localStorage.getItem('hostToken');
    if (!token) {
      router.push('/');
      return;
    }
    setHostToken(token);
  }, [router]);

  useEffect(() => {
    if (!roomId) return;

    // 使用 ngrok 地址，否则回退到 localhost
    const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || (typeof window !== 'undefined' ? `${window.location.protocol}//${window.location.host}` : '');
    const joinUrl = `${baseUrl}/join/${roomId}`;
    console.log('Join URL for QR code:', joinUrl);

    QRCode.toDataURL(joinUrl, {
      width: 200,
      margin: 2,
      color: {
        dark: '#4F46E5',
        light: '#FFFFFF',
      },
    }).then(setQrCodeUrl);

    const fetchRoom = async () => {
      try {
        const res = await fetch(`/undercover/api/rooms/${roomId}?t=${Date.now()}`);
        if (res.ok) {
          const data = await res.json();
          console.log('Host fetchRoom:', data.players?.length, 'players', data.players?.map((p: any) => p.nickname));
          setRoom(data);
        } else {
          console.error('Host fetchRoom failed:', res.status);
        }
      } catch (err) {
        console.error('Failed to fetch room:', err);
      }
    };

    fetchRoom();
    const interval = setInterval(fetchRoom, 2000);
    return () => clearInterval(interval);
  }, [roomId]);

  const handleDealCards = async (useRandom: boolean) => {
    if (!hostToken) return;

    if (!useRandom) {
      if (!civilianWord) {
        setError('请填写平民词');
        return;
      }
      if (undercoverWords.some(w => !w.trim())) {
        setError('请填写所有卧底词');
        return;
      }
    }

    setIsDealing(true);
    setError('');

    try {
      const res = await fetch(`/undercover/api/rooms/${roomId}/deal`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          hostToken,
          useRandom,
          civilianWord: useRandom ? undefined : civilianWord,
          undercoverWords: useRandom ? undefined : undercoverWords.filter(w => w.trim()),
          undercoverCount: useRandom ? 1 : undercoverCount,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || '发牌失败');
      }

      setRoom((prev) => prev ? {
        ...prev,
        status: 'playing',
        players: data.players.map((p: any) => ({
          id: p.id,
          number: p.number,
          nickname: p.nickname,
          isAlive: true,
          isUndercover: p.isUndercover,
          word: p.word,
          pinyin: p.pinyin,
        })),
        civilianWord: data.civilianWord,
        civilianPinyin: data.civilianPinyin,
        undercoverWords: data.undercoverWords,
        undercoverPinyins: data.undercoverPinyins,
        undercoverCount: data.undercoverCount,
      } : null);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setIsDealing(false);
    }
  };

  const handleNextSpeaker = async () => {
    if (!hostToken || !room) return;

    try {
      const res = await fetch(`/undercover/api/rooms/${roomId}/action`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'next_speaker',
          hostToken,
        }),
      });

      const data = await res.json();

      if (res.ok) {
        setRoom((prev) => prev ? {
          ...prev,
          currentSpeakerIndex: data.currentSpeakerIndex,
        } : null);
      }
    } catch (err) {
      console.error('Failed to next speaker:', err);
    }
  };

  const handleRedeal = async () => {
    if (!hostToken || !room) return;

    try {
      const res = await fetch(`/undercover/api/rooms/${roomId}/deal`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          hostToken,
          useRandom: true,
          undercoverCount: room.undercoverCount || 1,
        }),
      });

      if (res.ok) {
        const data = await res.json();
        setRoom((prev) => prev ? {
          ...prev,
          status: 'playing',
          civilianWord: data.civilianWord,
          civilianPinyin: data.civilianPinyin,
          undercoverWords: data.undercoverWords,
          undercoverPinyins: data.undercoverPinyins,
          undercoverCount: data.undercoverCount,
          players: data.players,
          currentSpeakerIndex: 0,
        } : null);
      }
    } catch (err) {
      console.error('Failed to redeal:', err);
    }
  };

  const handleEndGame = async () => {
    if (!hostToken) return;

    try {
      await fetch(`/undercover/api/rooms/${roomId}/action`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'end_game',
          hostToken,
        }),
      });

      router.push('/');
    } catch (err) {
      console.error('Failed to end game:', err);
    }
  };

  // 暂停游戏，允许新玩家加入（不清除词语和玩家状态）
  const handlePauseGame = async () => {
    if (!hostToken) return;

    try {
      await fetch(`/undercover/api/rooms/${roomId}/action`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'allow_join',
          hostToken,
        }),
      });
    } catch (err) {
      console.error('Failed to pause game:', err);
    }
  };

  const handleRestart = async () => {
    if (!hostToken) return;

    try {
      const res = await fetch(`/undercover/api/rooms/${roomId}/action`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'reset_game',
          hostToken,
        }),
      });

      if (res.ok) {
        const data = await res.json();
        setRoom((prev) => prev ? {
          ...prev,
          status: 'waiting',
          civilianWord: '',
          civilianPinyin: '',
          undercoverWord: '',
          undercoverPinyin: '',
          currentRound: 0,
          currentSpeakerIndex: 0,
          undercoverIndex: -1,
          players: prev.players.map(p => ({
            ...p,
            isUndercover: false,
            isAlive: true,
            hasRevealed: false,
            votedFor: null,
          })),
        } : null);
        setGameResult(null);
      }
    } catch (err) {
      console.error('Failed to restart game:', err);
    }
  };

  const getCurrentSpeaker = useCallback(() => {
    if (!room || room.status !== 'playing') return null;
    const alivePlayers = room.players.filter((p) => p.isAlive);
    return alivePlayers[room.currentSpeakerIndex || 0];
  }, [room]);

  if (!hostToken) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <p className="text-gray-600">加载中...</p>
      </div>
    );
  }

  const currentSpeaker = getCurrentSpeaker();
  const alivePlayers = room?.players.filter((p) => p.isAlive) || [];
  const canDeal = room?.status === 'waiting' && (room?.players.length || 0) >= 2;

  return (
    <main className="min-h-screen bg-gradient-to-br from-indigo-50 to-purple-100 p-4">
      <div className="max-w-2xl mx-auto">
        <div className="text-center mb-6">
          <h1 className="text-3xl font-bold text-indigo-600 mb-2">主持人控制台</h1>
          <p className="text-gray-600">房间号: <span className="font-mono font-bold text-xl">{roomId}</span></p>
        </div>

        <div className="grid md:grid-cols-2 gap-6">
          <div className="bg-white rounded-2xl shadow-xl p-6">
            <h2 className="text-xl font-semibold text-gray-800 mb-4">扫码加入</h2>
            {qrCodeUrl ? (
              <div className="flex justify-center mb-4">
                <img src={qrCodeUrl} alt="QR Code" className="rounded-xl" />
              </div>
            ) : (
              <div className="h-[200px] flex items-center justify-center bg-gray-100 rounded-xl mb-4">
                <p className="text-gray-500">加载中...</p>
              </div>
            )}
            <p className="text-center text-sm text-gray-500">
              或访问: /join/{roomId}
            </p>
          </div>

          <div className="bg-white rounded-2xl shadow-xl p-6">
            <h2 className="text-xl font-semibold text-gray-800 mb-4">玩家列表</h2>
            <div className="space-y-2 mb-4 max-h-[300px] overflow-y-auto">
              {room?.players.map((player, idx) => (
                <div
                  key={player.id}
                  className={`flex items-center justify-between p-3 rounded-xl ${
                    player.isUndercover ? 'bg-red-50' : (player.isAlive ? 'bg-green-50' : 'bg-gray-100')
                  } ${
                    room.status === 'playing' && alivePlayers[room.currentSpeakerIndex || 0]?.id === player.id
                      ? 'ring-2 ring-indigo-500'
                      : ''
                  }`}
                >
                  <span className="flex items-center gap-2">
                    <span className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold ${
                      player.isAlive ? 'bg-indigo-100 text-indigo-600' : 'bg-gray-200 text-gray-400'
                    }`}>
                      {player.number}
                    </span>
                    <span className="font-medium">
                      {player.nickname}
                      {room.status === 'playing' && alivePlayers[room.currentSpeakerIndex || 0]?.id === player.id && (
                        <span className="ml-2 text-xs bg-indigo-100 text-indigo-600 px-2 py-1 rounded-full">发言中</span>
                      )}
                    </span>
                  </span>
                  <div className="flex items-center gap-2">
                    {player.word && (
                      <span className={`font-bold ${player.isUndercover ? 'text-red-600' : 'text-green-600'}`}>
                        {player.word}
                      </span>
                    )}
                    <span className={`text-sm ${player.isAlive ? 'text-green-600' : 'text-gray-400'}`}>
                      {player.isAlive ? '存活' : '出局'}
                    </span>
                  </div>
                </div>
              ))}
              {(!room?.players || room.players.length === 0) && (
                <p className="text-gray-500 text-center py-4">等待玩家加入...</p>
              )}
            </div>
            <p className="text-sm text-gray-500">
              {room?.players.length || 0} / {room?.playerCount || 0} 人
            </p>
          </div>
        </div>

        {room?.status === 'waiting' && (
          <div className="bg-white rounded-2xl shadow-xl p-6 mt-6">
            <h2 className="text-xl font-semibold text-gray-800 mb-4">设置词语</h2>

            <div className="mb-4">
              <label className="flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  checked={useCustomWords}
                  onChange={(e) => setUseCustomWords(e.target.checked)}
                  className="w-5 h-5 text-indigo-600 rounded focus:ring-indigo-500"
                />
                <span className="ml-2 text-gray-700">使用自定义词语</span>
              </label>
            </div>

            {useCustomWords && (
              <div className="space-y-4 mb-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">平民词（所有人相同）</label>
                  <input
                    type="text"
                    value={civilianWord}
                    onChange={(e) => setCivilianWord(e.target.value)}
                    placeholder="例如：苹果"
                    className="w-full px-4 py-2 border border-gray-300 rounded-xl focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">卧底数量</label>
                  <select
                    value={undercoverCount}
                    onChange={(e) => {
                      const count = parseInt(e.target.value);
                      setUndercoverCount(count);
                      const newWords = [...undercoverWords];
                      while (newWords.length < count) {
                        newWords.push('');
                      }
                      setUndercoverWords(newWords);
                    }}
                    className="w-full px-4 py-2 border border-gray-300 rounded-xl focus:ring-2 focus:ring-indigo-500"
                  >
                    <option value={1}>1个卧底</option>
                    <option value={2}>2个卧底</option>
                    <option value={3}>3个卧底</option>
                  </select>
                </div>
                {undercoverWords.slice(0, undercoverCount).map((word, idx) => (
                  <div key={idx}>
                    <label className="block text-sm font-medium text-gray-700 mb-1">卧底{idx + 1}词（每个卧底不同）</label>
                    <input
                      type="text"
                      value={word}
                      onChange={(e) => {
                        const newWords = [...undercoverWords];
                        newWords[idx] = e.target.value;
                        setUndercoverWords(newWords);
                      }}
                      placeholder={`例如：梨${idx + 1}`}
                      className="w-full px-4 py-2 border border-gray-300 rounded-xl focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>
                ))}
                <p className="text-sm text-gray-500">拼音将自动生成</p>
              </div>
            )}

            {error && (
              <p className="text-red-500 text-sm mb-4">{error}</p>
            )}

            <div className="flex gap-3">
              <button
                onClick={() => handleDealCards(true)}
                disabled={!canDeal || isDealing}
                className="flex-1 py-3 px-4 bg-green-600 hover:bg-green-700 text-white font-semibold rounded-xl transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isDealing ? '发牌中...' : '随机发牌'}
              </button>
              {useCustomWords && (
                <button
                  onClick={() => handleDealCards(false)}
                  disabled={!canDeal || isDealing}
                  className="flex-1 py-3 px-4 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold rounded-xl transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  使用自定义词
                </button>
              )}
            </div>

            {!canDeal && (
              <p className="text-sm text-gray-500 mt-2">至少需要2名玩家才能发牌</p>
            )}
          </div>
        )}

        {room?.status === 'playing' && (
          <div className="bg-white rounded-2xl shadow-xl p-6 mt-6">
            <h2 className="text-xl font-semibold text-gray-800 mb-4">游戏进行中</h2>

            {currentSpeaker && (
              <div className="bg-indigo-50 rounded-xl p-4 mb-4">
                <p className="text-sm text-gray-600">当前发言</p>
                <p className="text-2xl font-bold text-indigo-600">{currentSpeaker.nickname}</p>
              </div>
            )}

            <div className="flex gap-3">
              <button
                onClick={handleNextSpeaker}
                className="flex-1 py-3 px-4 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold rounded-xl transition-colors"
              >
                下一个
              </button>
              <button
                onClick={handleRedeal}
                className="flex-1 py-3 px-4 bg-orange-500 hover:bg-orange-600 text-white font-semibold rounded-xl transition-colors"
              >
                重新发牌
              </button>
              <button
                onClick={handlePauseGame}
                className="flex-1 py-3 px-4 bg-gray-500 hover:bg-gray-600 text-white font-semibold rounded-xl transition-colors"
              >
                暂停+加人
              </button>
            </div>
          </div>
        )}

        {room?.status === 'ended' && (
          <div className="bg-white rounded-2xl shadow-xl p-6 mt-6">
            <h2 className="text-xl font-semibold text-gray-800 mb-4">游戏结束</h2>
            <div className="flex gap-3">
              <button
                onClick={handleRestart}
                className="flex-1 py-3 px-4 bg-green-600 hover:bg-green-700 text-white font-semibold rounded-xl transition-colors"
              >
                重新发牌
              </button>
              <button
                onClick={handleEndGame}
                className="flex-1 py-3 px-4 bg-gray-600 hover:bg-gray-700 text-white font-semibold rounded-xl transition-colors"
              >
                结束并返回首页
              </button>
            </div>
          </div>
        )}

        <div className="bg-white rounded-2xl shadow-xl p-6 mt-6">
          <h2 className="text-xl font-semibold text-gray-800 mb-4">主持人须知</h2>
          <ul className="space-y-2 text-sm text-gray-600">
            <li>• 1. 玩家扫码加入房间后，点击"发牌"</li>
            <li>• 2. 每个玩家会看到自己的词语</li>
            <li>• 3. 控制发言顺序，点击"下一个"切换</li>
            <li>• 4. 点击"重新发牌"可换新词（玩家不变）</li>
            <li>• 5. 点击"暂停+加人"可暂停游戏，允许新玩家扫码加入</li>
          </ul>
        </div>
      </div>
    </main>
  );
}