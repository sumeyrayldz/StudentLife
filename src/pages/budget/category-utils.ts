import type { CategoryIconName } from './CategoryIcon';

export const categoryDefinitions: Array<{ key: string; color: string; icon: CategoryIconName }> = [
  { key: 'foodAndBeverage', color: '#293b73', icon: 'food' },
  { key: 'transportation', color: '#4e9cf4', icon: 'bus' },
  { key: 'housing', color: '#58c68c', icon: 'home' },
  { key: 'entertainment', color: '#ffcc48', icon: 'game' },
  { key: 'clothing', color: '#ed8a63', icon: 'clothing' },
  { key: 'other', color: '#f17aa8', icon: 'ellipsis' },
];

const namesByKey: Record<string, string[]> = {
  foodAndBeverage: ['foodAndBeverage', 'Food & Beverage', 'G\u0131da & \u0130\u00e7ecek'],
  transportation: ['transportation', 'Transportation', 'Ula\u015f\u0131m'],
  housing: ['housing', 'Housing', 'Bar\u0131nma'],
  entertainment: ['entertainment', 'Entertainment', 'E\u011flence'],
  clothing: ['clothing', 'Clothing', 'Giyim'],
  other: ['other', 'Other', 'Di\u011fer'],
};

function normalizedName(value: string) {
  return value.trim().toLocaleLowerCase('tr-TR').normalize('NFKC');
}

export function categoryKeyFromName(value: string) {
  const normalized = normalizedName(value);
  return Object.entries(namesByKey).find(([, aliases]) => aliases.some((alias) => normalizedName(alias) === normalized))?.[0];
}

export function categoryKeyForLimit(key: string) {
  return key.startsWith('custom:') ? categoryKeyFromName(key.slice('custom:'.length)) : key;
}

export function categoryIconForKey(key: string): CategoryIconName {
  const canonicalKey = categoryKeyForLimit(key);
  return categoryDefinitions.find((item) => item.key === canonicalKey)?.icon ?? 'coins';
}
