/**
 * 纯内存存储 - 不依赖任何外部服务
 * 适用于本地运行 + ngrok 穿透
 * 
 * 注意：服务器重启后所有数据会丢失，每场游戏前确保服务器运行
 */

import { Room, Player } from './types';

// 内存存储
const rooms = new Map<string, Room>();
const playerTokens = new Map<string, { roomId: string; playerId: string }>();

function generateId(length: number = 6): string {
  const chars = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  let result = '';
  for (let i = 0; i < length; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return result;
}

function generateToken(): string {
  return generateId(32);
}

export { generateToken, generateId };

export const storage = {
  async createRoom(hostToken: string, playerCount: number): Promise<Room> {
    let id = generateId();
    // 确保ID唯一
    while (rooms.has(id)) {
      id = generateId();
    }
    
    const room: Room = {
      id,
      hostToken,
      playerCount,
      civilianWord: '',
      civilianPinyin: '',
      undercoverWords: [],
      undercoverPinyins: [],
      undercoverCount: 1,
      players: [],
      status: 'waiting',
      currentRound: 0,
      currentSpeakerIndex: 0,
      createdAt: Date.now(),
      undercoverIndices: [],
    };

    rooms.set(id, room);
    console.log('[MemoryStorage] Room created:', id, '| Total rooms:', rooms.size);
    return room;
  },

  async getRoom(id: string): Promise<Room | null> {
    const room = rooms.get(id);
    console.log('[MemoryStorage] getRoom:', id, room ? '✓' : '✗', '| Total:', rooms.size);
    return room || null;
  },

  async updateRoom(id: string, updates: Partial<Room>): Promise<Room | null> {
    const room = rooms.get(id);
    if (!room) return null;
    Object.assign(room, updates);
    return room;
  },

  async addPlayer(roomId: string, nickname: string): Promise<Player | null> {
    const room = rooms.get(roomId);
    if (!room) {
      console.log('[MemoryStorage] addPlayer failed: room not found', roomId);
      return null;
    }

    const player: Player = {
      id: generateId(8),
      token: generateToken(),
      nickname,
      isUndercover: false,
      isAlive: true,
      hasRevealed: false,
      votedFor: null,
      number: room.players.length + 1,
    };

    room.players.push(player);
    playerTokens.set(player.token, { roomId, playerId: player.id });
    
    console.log('[MemoryStorage] Player added:', nickname, '| token:', player.token, '| room:', roomId);
    return player;
  },

  async getPlayerByToken(token: string): Promise<{ room: Room; player: Player } | null> {
    const mapping = playerTokens.get(token);
    if (!mapping) {
      console.log('[MemoryStorage] Token not found:', token);
      return null;
    }

    const room = rooms.get(mapping.roomId);
    if (!room) {
      console.log('[MemoryStorage] Room from token not found');
      return null;
    }

    const player = room.players.find(p => p.id === mapping.playerId);
    if (!player) {
      console.log('[MemoryStorage] Player from token not found');
      return null;
    }

    return { room, player };
  },

  async isHost(roomId: string, token: string): Promise<boolean> {
    const room = rooms.get(roomId);
    return room?.hostToken === token;
  },

  async dealWords(
    roomId: string,
    civilianWord: string,
    civilianPinyin: string,
    undercoverWords: string[],
    undercoverPinyins: string[],
    undercoverCount: number
  ): Promise<Room | null> {
    const room = rooms.get(roomId);
    if (!room) return null;

    room.civilianWord = civilianWord;
    room.civilianPinyin = civilianPinyin;
    room.undercoverWords = undercoverWords;
    room.undercoverPinyins = undercoverPinyins;
    room.undercoverCount = undercoverCount;
    room.status = 'playing';
    room.currentRound = 1;

    const playerCount = room.players.length;
    const indices: number[] = [];
    while (indices.length < undercoverCount && indices.length < playerCount) {
      const idx = Math.floor(Math.random() * playerCount);
      if (!indices.includes(idx)) {
        indices.push(idx);
      }
    }
    room.undercoverIndices = indices;

    room.players.forEach((player, index) => {
      player.isUndercover = indices.includes(index);
      player.hasRevealed = false;
      player.isAlive = true;
      player.votedFor = null;
      if (player.isUndercover) {
        const undercoverIndex = indices.indexOf(index);
        player.word = undercoverWords[undercoverIndex] || undercoverWords[0];
        player.pinyin = undercoverPinyins[undercoverIndex] || undercoverPinyins[0];
      } else {
        player.word = civilianWord;
        player.pinyin = civilianPinyin;
      }
    });

    console.log('[MemoryStorage] Words dealt in room:', roomId);
    return room;
  },

  async startVoting(roomId: string): Promise<Room | null> {
    const room = rooms.get(roomId);
    if (!room) return null;
    room.status = 'voting';
    room.players.forEach(p => { p.votedFor = null; });
    return room;
  },

  async castVote(roomId: string, playerId: string, votedForId: string): Promise<Room | null> {
    const room = rooms.get(roomId);
    if (!room) return null;
    const player = room.players.find(p => p.id === playerId);
    if (player) player.votedFor = votedForId;
    return room;
  },

  async eliminatePlayer(roomId: string, playerId: string): Promise<{ room: Room; eliminated: Player; isUndercover: boolean } | null> {
    const room = rooms.get(roomId);
    if (!room) return null;
    const player = room.players.find(p => p.id === playerId);
    if (!player) return null;
    player.isAlive = false;
    const isUndercover = player.isUndercover;
    return { room, eliminated: player, isUndercover };
  },

  async endGame(roomId: string): Promise<Room | null> {
    const room = rooms.get(roomId);
    if (!room) return null;
    room.status = 'ended';
    return room;
  },

  async resetGame(roomId: string): Promise<Room | null> {
    const room = rooms.get(roomId);
    if (!room) return null;
    room.status = 'waiting';
    room.civilianWord = '';
    room.civilianPinyin = '';
    room.undercoverWords = [];
    room.undercoverPinyins = [];
    room.undercoverCount = 1;
    room.currentRound = 0;
    room.currentSpeakerIndex = 0;
    room.undercoverIndices = [];
    room.players.forEach(player => {
      player.isUndercover = false;
      player.isAlive = true;
      player.hasRevealed = false;
      player.votedFor = null;
      player.word = undefined;
      player.pinyin = undefined;
    });
    return room;
  },

  async allowJoin(roomId: string): Promise<Room | null> {
    const room = rooms.get(roomId);
    if (!room) return null;
    // 只允许在 playing 状态下暂停，允许新玩家加入
    if (room.status === 'playing') {
      room.status = 'waiting';
    }
    return room;
  },

  // 调试用
  debugGetAllRooms(): Room[] {
    return Array.from(rooms.values());
  }
};
