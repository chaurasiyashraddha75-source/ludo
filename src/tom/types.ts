export type TomMood =
  | 'idle'
  | 'listening'
  | 'speaking'
  | 'eating'
  | 'cleaning'
  | 'happy';

export interface FoodItem {
  id: string;
  name: string;
  emoji: string;
  price: number;
  hungerGain: number;
  happyGain: number;
  messiness: number;
}

export type PantryInventory = Record<string, number>;

export type PanelTab = 'pantry' | 'shop';

export type MicStatus =
  | 'off'
  | 'requesting'
  | 'ready'
  | 'denied'
  | 'unsupported';
