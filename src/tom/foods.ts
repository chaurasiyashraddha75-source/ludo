import type {FoodItem, PantryInventory} from './types';

export const FOOD_CATALOG: readonly FoodItem[] = [
  {
    id: 'milk',
    name: 'Warm Milk',
    emoji: '🥛',
    price: 10,
    hungerGain: 20,
    happyGain: 8,
    messiness: 4,
  },
  {
    id: 'fish',
    name: 'Tuna Snack',
    emoji: '🐟',
    price: 18,
    hungerGain: 35,
    happyGain: 14,
    messiness: 8,
  },
  {
    id: 'sushi',
    name: 'Salmon Sushi',
    emoji: '🍣',
    price: 24,
    hungerGain: 45,
    happyGain: 20,
    messiness: 6,
  },
  {
    id: 'cake',
    name: 'Berry Cake',
    emoji: '🍰',
    price: 22,
    hungerGain: 28,
    happyGain: 26,
    messiness: 14,
  },
  {
    id: 'burger',
    name: 'Cat Burger',
    emoji: '🍔',
    price: 30,
    hungerGain: 55,
    happyGain: 18,
    messiness: 16,
  },
  {
    id: 'chicken',
    name: 'Crispy Drumstick',
    emoji: '🍗',
    price: 35,
    hungerGain: 68,
    happyGain: 24,
    messiness: 15,
  },
] as const;

export const INITIAL_PANTRY: PantryInventory = {
  milk: 2,
  fish: 1,
  sushi: 0,
  cake: 0,
  burger: 0,
  chicken: 0,
};
