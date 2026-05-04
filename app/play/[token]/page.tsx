'use client';

import { useState, useEffect } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { gameRules } from '@/lib/rules';

interface PlayerData {
  id: string;
  number?: number;
  isUndercover?: boolean;
  isAlive: boolean;
  word?: string;
  pinyin?: string;
  status: string;
  currentSpeakerIndex?: number;
  alivePlayers?: { id: string; number?: number }[];
}

export default function PlayerPage() {
  const router = useRouter();
  const params = useParams();
  const token = params.token as string;

  const [playerData, setPlayerData] = useState<PlayerData | null>(null);
  const [isWordVisible, setIsWordVisible] = useState(true);
  const [hasVoted, setHasVoted] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [voteTarget, setVoteTarget] = useState<{ id: string; number?: number } | null>(null);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const res = await fetch(`/undercover/api/player/${token}?t=${Date.now()}`);
        const data = await res.json();
        
        if (!res.ok) {
          setError(data.error || '获取数据失败');
          setLoading(false);
          return;
        }
        
        setPlayerData(data);
        setHasVoted(data.hasVoted || false);
        setError('');
        setLoading(false);
        
        if (data.status === 'ended') {
          setIsWordVisible(true);
        }
      } catch (err) {
        setError('无法连接服务器');
        setLoading(false);
      }
    };

    fetchData();
    const interval = setInterval(fetchData, 3000);
    return () => clearInterval(interval);
  }, [token]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-purple-50 to-pink-100">
        <div className="text-center">
          <div className="w-16 h-16 border-4 border-purple-500 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-gray-600">加载中...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-red-50 to-orange-100">
        <div className="bg-white rounded-2xl shadow-xl p-8 max-w-md mx-4 text-center">
          <h2 className="text-2xl font-bold text-red-600 mb-4">出错了</h2>
          <p className="text-gray-600 mb-4">{error}</p>
          <button
            onClick={() => window.location.reload()}
            className="py-3 px-6 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-xl mr-2"
          >
            重新加载
          </button>
          <button
            onClick={() => router.push('/')}
            className="py-3 px-6 bg-red-600 hover:bg-red-700 text-white font-semibold rounded-xl"
          >
            返回首页
          </button>
        </div>
      </div>
    );
  }

  if (!playerData) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-purple-50 to-pink-100">
        <div className="text-center">
          <div className="w-16 h-16 border-4 border-purple-500 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-gray-600">正在连接...</p>
          <button
            onClick={() => window.location.reload()}
            className="mt-4 py-2 px-4 bg-purple-600 hover:bg-purple-700 text-white font-semibold rounded-xl"
          >
            刷新页面
          </button>
        </div>
      </div>
    );
  }

  const alivePlayers = playerData.alivePlayers || [];

  return (
    <main className="min-h-screen bg-gradient-to-br from-purple-50 to-pink-100 pb-20">
      <div className="max-w-lg mx-auto px-4 py-6">
        <div className="text-center mb-6">
          <p className="text-lg text-gray-500 mb-2">你的编号是 / Your Number</p>
          <div className="w-24 h-24 rounded-full bg-purple-600 text-white flex items-center justify-center text-5xl font-bold mx-auto shadow-lg">
            {playerData.number}
          </div>
          <p className={`mt-3 text-lg ${playerData.isAlive ? 'text-green-600' : 'text-gray-500'}`}>
            {playerData.isAlive ? '● 游戏中 / In Game' : '○ 已出局 / Eliminated'}
          </p>
        </div>

        {playerData.isAlive && playerData.status !== 'waiting' && (
          <div className="bg-white rounded-2xl shadow-xl p-6 mb-6">
            <div className="text-center mb-4">
              <p className="text-sm text-gray-500 mb-2">你的词语是 / Your Word</p>
              {isWordVisible ? (
                <div>
                  <p className="text-4xl font-bold text-purple-600 mb-1">
                    {playerData.status === 'ended' 
                      ? (playerData.isUndercover ? '卧底' : '平民')
                      : playerData.word}
                  </p>
                  {playerData.status !== 'ended' && (
                    <p className="text-xl text-gray-500">{playerData.pinyin}</p>
                  )}
                </div>
              ) : (
                <div className="h-20 flex items-center justify-center">
                  <p className="text-gray-400 text-lg">已隐藏</p>
                </div>
              )}
            </div>
            {playerData.status !== 'ended' && (
              <button
                onClick={() => setIsWordVisible(!isWordVisible)}
                className="w-full py-3 px-4 bg-purple-100 hover:bg-purple-200 text-purple-700 font-medium rounded-xl"
              >
                {isWordVisible ? '隐藏词语 / Hide Word' : '显示词语 / Show Word'}
              </button>
            )}
          </div>
        )}

        {playerData.status === 'waiting' && (
          <div className="bg-white rounded-2xl shadow-xl p-6 mb-6 text-center">
            <div className="w-12 h-12 border-4 border-purple-500 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
            <p className="text-gray-600">等待主持人发牌... / Waiting for host to deal cards...</p>
            <p className="text-sm text-gray-500 mt-2">{alivePlayers.length} 人已加入 / {alivePlayers.length} players joined</p>
          </div>
        )}

        {playerData.status === 'voting' && playerData.isAlive && (
          <div className="bg-white rounded-2xl shadow-xl p-6 mb-6">
            <h2 className="text-lg font-semibold text-gray-800 mb-4 text-center">
              {hasVoted ? '已投票 / Voted' : '请投票选择卧底 / Vote for Undercover'}
            </h2>
            {hasVoted ? (
              <div className="text-center text-green-600">
                <p className="font-medium">投票已完成 / Vote Submitted</p>
                <p className="text-sm text-gray-500 mt-1">等待其他玩家... / Waiting for others...</p>
              </div>
            ) : voteTarget ? (
              <div className="text-center">
                <p className="text-gray-600 mb-4">确定投票给 #{voteTarget.number} 吗？/ Confirm vote for #{voteTarget.number}?</p>
                <div className="flex gap-3">
                  <button
                    onClick={() => setVoteTarget(null)}
                    className="flex-1 py-3 px-4 bg-gray-200 hover:bg-gray-300 text-gray-700 font-medium rounded-xl"
                  >
                    取消 / Cancel
                  </button>
                  <button
                    onClick={async () => {
                      try {
                        const res = await fetch(`/undercover/api/player/${token}/action`, {
                          method: 'POST',
                          headers: { 'Content-Type': 'application/json' },
                          body: JSON.stringify({ action: 'vote', targetPlayerId: voteTarget.id }),
                        });
                        if (res.ok) {
                          setHasVoted(true);
                          setVoteTarget(null);
                        }
                      } catch (err) {
                        console.error('Vote failed', err);
                      }
                    }}
                    className="flex-1 py-3 px-4 bg-red-500 hover:bg-red-600 text-white font-medium rounded-xl"
                  >
                    确认投票 / Confirm
                  </button>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-3 gap-2">
                {alivePlayers.filter(p => p.id !== playerData.id).map(p => (
                  <button
                    key={p.id}
                    onClick={() => setVoteTarget(p)}
                    className="py-4 px-2 bg-gray-100 hover:bg-gray-200 text-gray-700 font-medium rounded-xl flex flex-col items-center gap-1"
                  >
                    <span className="w-10 h-10 rounded-full bg-purple-100 text-purple-600 flex items-center justify-center text-lg font-bold">
                      {p.number}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        <div className="bg-white rounded-2xl shadow-xl p-6">
          <h2 className="text-lg font-semibold text-gray-800 mb-4 text-center">游戏规则 / Game Rules</h2>
          <div className="space-y-3">
            {gameRules.map((rule, idx) => (
              <div key={idx} className="border-b border-gray-100 pb-2 last:border-0">
                <p className="text-gray-800 text-sm">{rule.zh}</p>
                <p className="text-gray-500 text-xs">{rule.en}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </main>
  );
}
