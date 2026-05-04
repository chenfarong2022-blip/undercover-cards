import { Room, Player } from './types';
import { kv } from '@vercel/kv';

class VercelStorage {
  private readonly ROOM_PREFIX = 'room:';
  private readonly TOKEN_PREFIX = 'token:';
  private readonly ROOMS_SET = 'rooms';

  generateId(length: number = 6): string {
    const chars = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    let result = '';
    for (let i = 0; i < length; i++) {
      result += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return result;
  }

  generateToken(): string {
    return this.generateId(32);
  }

  async createRoom(hostToken: string, playerCount: number): Promise<Room> {
    const id = this.generateId();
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

    await kv.set(`${this.ROOM_PREFIX}${id}`, JSON.stringify(room));
    await kv.sadd(this.ROOMS_SET, id);

    return room;
  }

  async getRoom(id: string): Promise<Room | null> {
    const data = await kv.get<string>(`${this.ROOM_PREFIX}${id}`);
    if (!data) return null;
    return JSON.parse(data) as Room;
  }

  async updateRoom(id: string, updates: Partial<Room>): Promise<Room | null> {
    const room = await this.getRoom(id);
    if (!room) return null;

    Object.assign(room, updates);
    await kv.set(`${this.ROOM_PREFIX}${id}`, JSON.stringify(room));
    return room;
  }

  async addPlayer(roomId: string, nickname: string): Promise<Player | null> {
    const room = await this.getRoom(roomId);
    if (!room) return null;

    const player: Player = {
      id: this.generateId(8),
      token: this.generateToken(),
      nickname,
      isUndercover: false,
      isAlive: true,
      hasRevealed: false,
      votedFor: null,
      number: room.players.length + 1,
    };

    room.players.push(player);
    await kv.set(`${this.ROOM_PREFIX}${roomId}`, JSON.stringify(room));
    await kv.set(`${this.TOKEN_PREFIX}${player.token}`, JSON.stringify({ roomId, playerId: player.id }));

    return player;
  }

  async getPlayerByToken(token: string): Promise<{ room: Room; player: Player } | null> {
    const mapping = await kv.get<{ roomId: string; playerId: string }>(`${this.TOKEN_PREFIX}${token}`);
    if (!mapping) return null;

    const room = await this.getRoom(mapping.roomId);
    if (!room) return null;

    const player = room.players.find(p => p.id === mapping.playerId);
    if (!player) return null;

    return { room, player };
  }

  async getPlayerById(roomId: string, playerId: string): Promise<Player | null> {
    const room = await this.getRoom(roomId);
    if (!room) return null;
    return room.players.find(p => p.id === playerId) || null;
  }

  async removePlayer(token: string): Promise<void> {
    const mapping = await kv.get<{ roomId: string; playerId: string }>(`${this.TOKEN_PREFIX}${token}`);
    if (mapping) {
      const room = await this.getRoom(mapping.roomId);
      if (room) {
        room.players = room.players.filter(p => p.id !== mapping.playerId);
        await kv.set(`${this.ROOM_PREFIX}${mapping.roomId}`, JSON.stringify(room));
      }
      await kv.del(`${this.TOKEN_PREFIX}${token}`);
    }
  }

  async dealWords(
    roomId: string,
    civilianWord: string,
    civilianPinyin: string,
    undercoverWords: string[],
    undercoverPinyins: string[],
    undercoverCount: number
  ): Promise<Room | null> {
    const room = await this.getRoom(roomId);
    if (!room) return null;

    room.civilianWord = civilianWord;
    room.civilianPinyin = civilianPinyin;
    room.undercoverWords = undercoverWords;
    room.undercoverPinyins = undercoverPinyins;
    room.undercoverCount = undercoverCount;
    room.status = 'playing';
    room.currentRound = 1;

    const indices: number[] = [];
    while (indices.length < undercoverCount && indices.length < room.players.length) {
      const idx = Math.floor(Math.random() * room.players.length);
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

    await kv.set(`${this.ROOM_PREFIX}${roomId}`, JSON.stringify(room));
    return room;
  }

  async startVoting(roomId: string): Promise<Room | null> {
    const room = await this.getRoom(roomId);
    if (!room) return null;

    room.status = 'voting';
    room.players.forEach(p => {
      p.votedFor = null;
    });

    await kv.set(`${this.ROOM_PREFIX}${roomId}`, JSON.stringify(room));
    return room;
  }

  async castVote(roomId: string, playerId: string, votedForId: string): Promise<Room | null> {
    const room = await this.getRoom(roomId);
    if (!room) return null;

    const player = room.players.find(p => p.id === playerId);
    if (player) {
      player.votedFor = votedForId;
    }

    await kv.set(`${this.ROOM_PREFIX}${roomId}`, JSON.stringify(room));
    return room;
  }

  async eliminatePlayer(roomId: string, playerId: string): Promise<{ room: Room; eliminated: Player; isUndercover: boolean } | null> {
    const room = await this.getRoom(roomId);
    if (!room) return null;

    const player = room.players.find(p => p.id === playerId);
    if (!player) return null;

    player.isAlive = false;
    const isUndercover = player.isUndercover;

    await kv.set(`${this.ROOM_PREFIX}${roomId}`, JSON.stringify(room));
    return { room, eliminated: player, isUndercover };
  }

  async endGame(roomId: string): Promise<Room | null> {
    const room = await this.getRoom(roomId);
    if (!room) return null;

    room.status = 'ended';
    await kv.set(`${this.ROOM_PREFIX}${roomId}`, JSON.stringify(room));
    return room;
  }

  isHost(roomId: string, token: string): boolean {
    return true;
  }
}

export const vercelStorage = new VercelStorage();