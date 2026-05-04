export interface Player {
  id: string;
  token: string;
  nickname: string;
  isUndercover: boolean;
  isAlive: boolean;
  hasRevealed: boolean;
  votedFor: string | null;
  number: number;
  word?: string;
  pinyin?: string;
}

export interface Room {
  id: string;
  hostToken: string;
  playerCount: number;
  civilianWord: string;
  civilianPinyin: string;
  undercoverWords: string[];
  undercoverPinyins: string[];
  undercoverCount: number;
  players: Player[];
  status: 'waiting' | 'playing' | 'voting' | 'ended';
  currentRound: number;
  currentSpeakerIndex: number;
  createdAt: number;
  undercoverIndices: number[];
}

export interface GameAction {
  type: 'player_joined' | 'player_left' | 'game_started' | 'word_dealt' | 'next_speaker' | 'start_voting' | 'vote_cast' | 'player_eliminated' | 'game_ended';
  roomId: string;
  data?: any;
  timestamp: number;
}

export interface WordPair {
  civilian: string;
  civilianPinyin: string;
  undercover: string;
  undercoverPinyin: string;
}