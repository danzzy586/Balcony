import type { ChoiceItem } from "./types.ts";

export type MenuSet = {
  id: string;
  title: string;
  description: string;
  mode: "1" | "2";
  items: ChoiceItem[];
};
export const menuSets: MenuSet[] = [
  {
    id: "quiet-evening",
    title: "Тихий вечер",
    description: "Нежная рыба и белое вино",
    mode: "1",
    items: [
      { itemId: "dish-5", quantity: 1, serving: "portion" },
      { itemId: "wine-6", quantity: 1, serving: "glass" },
    ],
  },
  {
    id: "evening-for-two",
    title: "Вечер на двоих",
    description: "Закуска, два горячих и бутылка вина",
    mode: "2",
    items: [
      { itemId: "dish-23", quantity: 1, serving: "portion" },
      { itemId: "dish-30", quantity: 2, serving: "portion" },
      { itemId: "wine-7", quantity: 1, serving: "bottle" },
    ],
  },
  {
    id: "fire-and-red",
    title: "Огонь и красное",
    description: "Мясо на углях и насыщенное красное",
    mode: "2",
    items: [
      { itemId: "dish-1", quantity: 1, serving: "portion" },
      { itemId: "dish-4", quantity: 2, serving: "portion" },
      { itemId: "wine-10", quantity: 1, serving: "bottle" },
    ],
  },
  {
    id: "cheese-and-bubbles",
    title: "Сыры и игристое",
    description: "Неспешная встреча за бокалом",
    mode: "2",
    items: [
      { itemId: "dish-2", quantity: 1, serving: "portion" },
      { itemId: "dish-26", quantity: 1, serving: "portion" },
      { itemId: "wine-20", quantity: 1, serving: "bottle" },
    ],
  },
  {
    id: "garden",
    title: "Вкус сада",
    description: "Овощи, грибы и лёгкое белое",
    mode: "1",
    items: [
      { itemId: "dish-25", quantity: 1, serving: "portion" },
      { itemId: "dish-31", quantity: 1, serving: "portion" },
      { itemId: "wine-15", quantity: 1, serving: "glass" },
    ],
  },
  {
    id: "duck-and-pinot",
    title: "Утка и Пино Нуар",
    description: "Тёплые вкусы для вечера вдвоём",
    mode: "2",
    items: [
      { itemId: "dish-28", quantity: 2, serving: "portion" },
      { itemId: "dish-33", quantity: 2, serving: "portion" },
      { itemId: "wine-8", quantity: 1, serving: "bottle" },
    ],
  },
];
