import { pinyin } from 'pinyin-pro';

export function convertToPinyin(text: string): string {
  if (!text) return '';
  
  const py = pinyin(text, {
    toneType: 'none',
    type: 'array',
  });
  
  return py.join(' ');
}

export function getWordPairPinyin(civilianWord: string, undercoverWord: string): {
  civilianPinyin: string;
  undercoverPinyin: string;
} {
  return {
    civilianPinyin: convertToPinyin(civilianWord),
    undercoverPinyin: convertToPinyin(undercoverWord),
  };
}