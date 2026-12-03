import type { Food } from "../types/models";

/**
 * EXAMPLE DATA ONLY.
 *
 * These are illustrative presets so the app isn't empty on first launch —
 * they are NOT nutrition recommendations, and values are approximate/rounded
 * for demo purposes. Runners should check actual product labels and enter
 * their own numbers; every field here is editable and every food here is
 * deletable. Nothing in SoloCrew should be read as endorsing these products.
 */
export const EXAMPLE_FOODS: Omit<Food, "id">[] = [
  {
    name: "Example Energy Gel (generic)",
    isCustom: false,
    servingDescription: "1 gel (32g packet)",
    perServing: { carbsG: 25, sodiumMg: 50, kcal: 100, caffeineMg: 0 },
    totalServingsAvailable: 6,
  },
  {
    name: "Example Caffeinated Gel (generic)",
    isCustom: false,
    servingDescription: "1 gel (32g packet)",
    perServing: { carbsG: 22, sodiumMg: 60, kcal: 90, caffeineMg: 50 },
    totalServingsAvailable: 4,
  },
  {
    name: "Orange Slices",
    isCustom: false,
    servingDescription: "1 slice",
    perServing: { carbsG: 4, sodiumMg: 0, kcal: 16, caffeineMg: 0 },
    totalServingsAvailable: 8,
  },
  {
    name: "Banana",
    isCustom: false,
    servingDescription: "1 medium banana",
    perServing: { carbsG: 27, sodiumMg: 1, kcal: 105, caffeineMg: 0 },
    totalServingsAvailable: 2,
  },
  {
    name: "Salted Potato",
    isCustom: false,
    servingDescription: "2 boiled potato pieces, salted",
    perServing: { carbsG: 15, sodiumMg: 300, kcal: 70, caffeineMg: 0 },
    totalServingsAvailable: 6,
  },
  {
    name: "Example Electrolyte Drink Mix",
    isCustom: false,
    servingDescription: "1 scoop in 500ml water",
    perServing: { carbsG: 20, sodiumMg: 400, kcal: 80, caffeineMg: 0 },
    totalServingsAvailable: 4,
  },
  {
    name: "Plain Pretzels",
    isCustom: false,
    servingDescription: "1 oz (~10 pretzels)",
    perServing: { carbsG: 22, sodiumMg: 490, kcal: 110, caffeineMg: 0 },
    totalServingsAvailable: 3,
  },
];
