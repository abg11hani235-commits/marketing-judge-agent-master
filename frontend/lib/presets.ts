import type { ProductInput } from './types'

export interface Preset {
  id: string
  label: string
  tag: string
  input: ProductInput
}

export const PRESETS: Preset[] = [
  {
    id: 'nile-roast',
    label: 'Nile Roast Cold Brew',
    tag: 'Trapped SKU',
    input: {
      name: 'Nile Roast Cold Brew',
      category: 'food-beverage',
      purchaseFrequency: 'replenishable',
      valueDriver: 'quality',
      landedCogs: 3.8,
      shippingPerOrder: 6.95,
      wholesaleBufferPct: 45,
      promoBufferPct: 15,
      returnRatePct: 3,
      returnRateUnknown: false,
      cac: 24,
      cacUnknown: false,
      usesPerUnit: 8,
      useLabel: 'cup',
      competitors: [
        { id: 'c1', name: 'Saqqara Cold Coffee', price: 16.99 },
        { id: 'c2', name: 'Delta Bean Co.', price: 18.5 },
        { id: 'c3', name: 'Brewline Concentrate', price: 21.99 },
        { id: 'c4', name: 'Morning Ritual Cold Brew', price: 24.99 },
      ],
    },
  },
  {
    id: 'lumina-serum',
    label: 'Lumina Vitamin C Serum',
    tag: 'Zero-Telemetry',
    input: {
      name: 'Lumina Vitamin C Serum',
      category: 'beauty-skincare',
      purchaseFrequency: 'replenishable',
      valueDriver: 'quality',
      landedCogs: 21.4,
      shippingPerOrder: 6.95,
      wholesaleBufferPct: 50,
      promoBufferPct: 20,
      returnRatePct: 0,
      returnRateUnknown: true,
      cac: 0,
      cacUnknown: true,
      usesPerUnit: 60,
      useLabel: 'application',
      competitors: [
        { id: 'c1', name: 'Glow Theory C15', price: 32 },
        { id: 'c2', name: 'Verdant Lab Ascorbic', price: 38 },
        { id: 'c3', name: 'Solenne Brightening', price: 45 },
        { id: 'c4', name: 'Maison Clair Serum', price: 52 },
        { id: 'c5', name: 'Dermaluxe C+E', price: 58 },
      ],
    },
  },
  {
    id: 'aether-oven',
    label: 'Aether Dutch Oven',
    tag: 'High-Ticket',
    input: {
      name: 'Aether Dutch Oven',
      category: 'home-kitchen',
      purchaseFrequency: 'one-time',
      valueDriver: 'quality',
      landedCogs: 62,
      shippingPerOrder: 18,
      wholesaleBufferPct: 50,
      promoBufferPct: 10,
      returnRatePct: 4,
      returnRateUnknown: false,
      cac: 55,
      cacUnknown: false,
      usesPerUnit: 260,
      useLabel: 'meal',
      competitors: [
        { id: 'c1', name: 'Hearthline Enameled', price: 99 },
        { id: 'c2', name: 'Fieldstone Cast Iron', price: 145 },
        { id: 'c3', name: 'Copperleaf Cocotte', price: 210 },
        { id: 'c4', name: 'Maison Fonte 5.5qt', price: 265 },
        { id: 'c5', name: 'Atelier Rouge Oven', price: 380 },
      ],
    },
  },
  {
    id: 'oasis-botanicals',
    label: 'Oasis Botanicals Prickly Pear Oil',
    tag: 'MENA Prestige',
    input: {
      name: 'Oasis Botanicals Prickly Pear Oil',
      category: 'beauty-skincare',
      purchaseFrequency: 'replenishable',
      valueDriver: 'prestige',
      landedCogs: 9.8,
      shippingPerOrder: 5.5,
      wholesaleBufferPct: 45,
      promoBufferPct: 12,
      returnRatePct: 5,
      returnRateUnknown: false,
      cac: 22,
      cacUnknown: false,
      usesPerUnit: 90,
      useLabel: 'application',
      competitors: [
        { id: 'c1', name: 'Atlas Elixir Facial Oil', price: 38 },
        { id: 'c2', name: 'Siwa Pure Botanicals', price: 46 },
        { id: 'c3', name: 'Nour Skin Rituals', price: 54 },
        { id: 'c4', name: 'Sahara Lumière Serum', price: 68 },
      ],
    },
  },
]

export const DISCOVERY_POOL: Record<string, { name: string; price: number }[]> = {
  'food-beverage': [
    { name: 'Kettle & Stone RTD', price: 17.49 },
    { name: 'Highland Cold Press', price: 22.99 },
    { name: 'Oasis Brew Bottles', price: 19.99 },
    { name: 'Cairo Coffee Lab', price: 15.99 },
    { name: 'Northwind Concentrate', price: 26.0 },
  ],
  'beauty-skincare': [
    { name: 'Aurelia C20 Drops', price: 42 },
    { name: 'Petal & Proof Serum', price: 36 },
    { name: 'Lucent Skin Lab', price: 49 },
    { name: 'Ode Botanica C', price: 55 },
    { name: 'Clearwave Vitamin C', price: 29 },
  ],
  'home-kitchen': [
    { name: 'Ironwood Heritage', price: 129 },
    { name: 'Bramble Enamelware', price: 175 },
    { name: 'Norden Cast Co.', price: 229 },
    { name: 'Vireo Cookware', price: 189 },
    { name: 'Laurent Cocotte', price: 310 },
  ],
  default: [
    { name: 'Category Leader', price: 39 },
    { name: 'Value Challenger', price: 24 },
    { name: 'Premium Incumbent', price: 59 },
    { name: 'DTC Upstart', price: 34 },
  ],
}
