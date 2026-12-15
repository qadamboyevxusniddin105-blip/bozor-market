import type { Category, CategoryId, PackShape, PackSpec, Product } from '../types.ts'

export const CATEGORIES: Category[] = [
  { id: 'fruits', name: 'Fruits', nameUz: 'Mevalar', color: '#e8553d' },
  { id: 'vegetables', name: 'Vegetables', nameUz: 'Sabzavotlar', color: '#3f9d4a' },
  { id: 'bakery', name: 'Bakery', nameUz: 'Non mahsulotlari', color: '#c98a3d' },
  { id: 'meat', name: 'Meat & Poultry', nameUz: "Go'sht", color: '#b8323a' },
  { id: 'dairy', name: 'Dairy & Eggs', nameUz: 'Sut mahsulotlari', color: '#3f86c9' },
  { id: 'drinks', name: 'Soft Drinks', nameUz: 'Ichimliklar', color: '#d6262f' },
  { id: 'water', name: 'Water', nameUz: 'Suv', color: '#2aa6d8' },
  { id: 'juices', name: 'Juices', nameUz: 'Sharbatlar', color: '#f29a1f' },
  { id: 'snacks', name: 'Snacks', nameUz: 'Gazaklar', color: '#e7b416' },
  { id: 'sweets', name: 'Sweets', nameUz: 'Shirinliklar', color: '#8a4bb8' },
  { id: 'grocery', name: 'Grocery', nameUz: 'Bakaleya', color: '#8b6a3e' },
  { id: 'household', name: 'Household', nameUz: "Ro'zg'or buyumlari", color: '#2f8f8a' },
]

export const CATEGORY_BY_ID = Object.fromEntries(CATEGORIES.map((c) => [c.id, c])) as Record<
  CategoryId,
  Category
>

/** Default physical size (m) for each packaging shape. */
const DEFAULT_SIZE: Record<PackShape, [number, number, number]> = {
  can: [0.066, 0.122, 0.066],
  bottle: [0.092, 0.33, 0.092],
  glass: [0.066, 0.24, 0.066],
  carton: [0.072, 0.235, 0.062],
  box: [0.19, 0.27, 0.06],
  bag: [0.2, 0.28, 0.07],
  jar: [0.08, 0.12, 0.08],
  tub: [0.09, 0.07, 0.09],
  tube: [0.075, 0.25, 0.075],
  bar: [0.13, 0.026, 0.045],
  jug: [0.16, 0.3, 0.1],
  pack: [0.3, 0.22, 0.2],
  tray: [0.22, 0.055, 0.16],
  loaf: [0.24, 0.11, 0.11],
  flatbread: [0.25, 0.045, 0.25],
  sausage: [0.3, 0.06, 0.06],
  round: [0.08, 0.075, 0.08],
  long: [0.2, 0.045, 0.045],
  cone: [0.18, 0.04, 0.04],
  banana: [0.22, 0.1, 0.17],
  grapes: [0.13, 0.17, 0.11],
  greens: [0.08, 0.26, 0.08],
}

/** EAN-13 with a valid check digit; 478 is the GS1 prefix for Uzbekistan. */
function ean13(seed: number, prefix = '478'): string {
  const body = (prefix + String(1000000000 + ((seed * 7919) % 899999999)).slice(-9)).slice(0, 12)
  let sum = 0
  for (let i = 0; i < 12; i++) sum += Number(body[i]) * (i % 2 === 0 ? 1 : 3)
  return body + ((10 - (sum % 10)) % 10)
}

let seq = 0
interface Opts {
  size?: [number, number, number]
  text?: string
  sub?: string
  unit?: 'pcs' | 'kg'
  stock?: number
  prefix?: string
}

function p(
  category: CategoryId,
  brand: string,
  name: string,
  volume: string,
  price: number,
  shape: PackShape,
  colors: [string, string, string],
  description: string,
  o: Opts = {},
): Product {
  seq += 1
  const pack: PackSpec = { shape, size: o.size ?? DEFAULT_SIZE[shape], colors, text: o.text, sub: o.sub }
  const slug = `${brand}-${name}-${volume}`
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
  return {
    id: `${category.slice(0, 3)}-${String(seq).padStart(3, '0')}-${slug}`.slice(0, 48),
    name,
    brand,
    category,
    price,
    unit: o.unit ?? 'pcs',
    volume,
    image: null,
    description,
    stock: o.stock ?? 40 + ((seq * 37) % 160),
    barcode: ean13(seq, o.prefix ?? (category === 'fruits' || category === 'vegetables' || category === 'meat' ? '200' : '478')),
    pack,
  }
}

const KG = { unit: 'kg' as const }
const can05: [number, number, number] = [0.066, 0.168, 0.066]
const slim: [number, number, number] = [0.053, 0.135, 0.053]
const pet05: [number, number, number] = [0.065, 0.22, 0.065]
const pet1: [number, number, number] = [0.08, 0.28, 0.08]
const pet2: [number, number, number] = [0.1, 0.35, 0.1]

export const PRODUCTS: Product[] = [
  // ───────────── Soft drinks ─────────────
  p('drinks', 'Coca-Cola', 'Coca-Cola Original', '1.5 L', 13900, 'bottle', ['#d7141f', '#ffffff', '#8a0c14'], 'The classic refreshing cola taste. Best served ice-cold. PET bottle, 1.5 litres.', { sub: 'Original Taste' }),
  p('drinks', 'Coca-Cola', 'Coca-Cola Original', '0.5 L', 7900, 'bottle', ['#d7141f', '#ffffff', '#8a0c14'], 'Classic Coca-Cola in a handy on-the-go 0.5 L bottle.', { size: pet05, sub: 'Original Taste' }),
  p('drinks', 'Coca-Cola', 'Coca-Cola Original can', '0.33 L', 6900, 'can', ['#d7141f', '#ffffff', '#8a0c14'], 'Coca-Cola in the iconic aluminium can. 330 ml.', { sub: 'Original Taste' }),
  p('drinks', 'Coca-Cola', 'Coca-Cola Zero Sugar', '1.5 L', 13900, 'bottle', ['#151515', '#e11b22', '#ffffff'], 'Great Coca-Cola taste with zero sugar and zero calories.', { sub: 'Zero Sugar' }),
  p('drinks', 'Pepsi', 'Pepsi Cola', '1.5 L', 12900, 'bottle', ['#0a3f9c', '#ffffff', '#e11b2b'], 'Bold, refreshing Pepsi cola. PET bottle, 1.5 litres.', { sub: 'Cola' }),
  p('drinks', 'Pepsi', 'Pepsi Cola', '0.5 L', 7500, 'bottle', ['#0a3f9c', '#ffffff', '#e11b2b'], 'Pepsi cola, 0.5 L bottle — perfect for lunch.', { size: pet05, sub: 'Cola' }),
  p('drinks', 'Pepsi', 'Pepsi Cola can', '0.33 L', 6500, 'can', ['#0a3f9c', '#ffffff', '#e11b2b'], 'Pepsi in a 330 ml can.', { sub: 'Cola' }),
  p('drinks', 'Pepsi', 'Pepsi Max', '0.33 L', 6500, 'can', ['#0b0b0b', '#1f62d8', '#ffffff'], 'Maximum taste, no sugar. 330 ml can.', { sub: 'Max · No Sugar' }),
  p('drinks', 'Fanta', 'Fanta Orange', '1.5 L', 12900, 'bottle', ['#f47b20', '#1b4fa0', '#ffffff'], 'Bright, bubbly orange-flavoured soft drink.', { sub: 'Orange' }),
  p('drinks', 'Fanta', 'Fanta Orange can', '0.33 L', 6500, 'can', ['#f47b20', '#1b4fa0', '#ffffff'], 'Fanta orange in a 330 ml can.', { sub: 'Orange' }),
  p('drinks', 'Sprite', 'Sprite Lemon-Lime', '1.5 L', 12900, 'bottle', ['#0d8a43', '#ffe600', '#ffffff'], 'Crisp lemon and lime flavoured soft drink.', { sub: 'Lemon-Lime' }),
  p('drinks', '7UP', '7UP Lemon', '1.5 L', 11900, 'bottle', ['#15a04a', '#e11b22', '#ffffff'], 'Clear, crisp lemon-lime soda.', { sub: 'Lemon' }),
  p('drinks', 'Mirinda', 'Mirinda Orange', '1.5 L', 11900, 'bottle', ['#ff8a00', '#0f6b2f', '#ffffff'], 'Fruity orange soda with a bold taste.', { sub: 'Orange' }),
  p('drinks', 'Red Bull', 'Red Bull Energy Drink', '0.25 L', 19900, 'can', ['#1d3a7a', '#c8c9cc', '#e11b22'], 'Energy drink with caffeine and taurine. 250 ml slim can.', { size: slim, sub: 'Energy Drink' }),
  p('drinks', 'Flash Up', 'Flash Up Energy', '0.45 L', 9900, 'can', ['#1a1a1a', '#ffd400', '#ffffff'], 'Energy drink, 450 ml can.', { size: can05, sub: 'Energy' }),
  p('drinks', 'Lipton', 'Lipton Ice Tea Lemon', '1 L', 10900, 'bottle', ['#ffd200', '#0b6b3a', '#e11b22'], 'Refreshing black iced tea with lemon flavour.', { size: pet1, sub: 'Ice Tea · Lemon' }),
  p('drinks', 'Coca-Cola', 'Coca-Cola Original', '2 L', 16900, 'bottle', ['#d7141f', '#ffffff', '#8a0c14'], 'Family size Coca-Cola, 2 litres.', { size: pet2, sub: 'Original Taste' }),

  // ───────────── Water ─────────────
  p('water', 'Hydrolife', 'Still Mineral Water', '1.5 L', 3900, 'bottle', ['#8fd3f4', '#0b4f8a', '#ffffff'], 'Natural still drinking water from artesian wells.', { sub: 'Still' }),
  p('water', 'Hydrolife', 'Sparkling Mineral Water', '1.5 L', 4200, 'bottle', ['#6cc1ea', '#0b3d75', '#ffffff'], 'Lightly carbonated mineral water.', { sub: 'Sparkling' }),
  p('water', 'Bonaqua', 'Bonaqua Still', '1.5 L', 4500, 'bottle', ['#3fa9f5', '#ffffff', '#0a4f9c'], 'Pure, still drinking water.', { sub: 'Still' }),
  p('water', 'Nestlé', 'Pure Life Water', '0.5 L', 2900, 'bottle', ['#4bb8e8', '#ffffff', '#0d3c74'], 'Purified drinking water, 0.5 L.', { size: pet05, text: 'Pure Life', sub: 'Still Water' }),
  p('water', 'Borjomi', 'Borjomi Mineral Water', '0.5 L', 18900, 'glass', ['#1d5d3a', '#f2e6c9', '#c8a24a'], 'Naturally carbonated volcanic mineral water in glass.', { sub: 'Mineral' }),
  p('water', 'Chortoq', 'Chortoq Mineral Water', '0.5 L', 7900, 'glass', ['#3a8fd0', '#ffffff', '#0c3a66'], 'Mineral water from the Chortoq springs of the Namangan region.', { sub: 'Mineral' }),
  p('water', 'Toza Suv', 'Drinking Water', '5 L', 9900, 'jug', ['#bfe6fa', '#0b5ea8', '#ffffff'], 'Purified table water in a convenient 5 L jug with handle.', { size: [0.17, 0.32, 0.12], sub: 'Drinking Water' }),

  // ───────────── Juices ─────────────
  p('juices', 'Rich', 'Rich Orange Juice', '1 L', 18900, 'carton', ['#f7941d', '#ffffff', '#1e1e1e'], '100% orange juice, no added sugar.', { sub: 'Orange 100%' }),
  p('juices', 'Rich', 'Rich Apple Juice', '1 L', 18900, 'carton', ['#7cb342', '#ffffff', '#1e1e1e'], '100% apple juice from selected apples.', { sub: 'Apple 100%' }),
  p('juices', 'Rich', 'Rich Cherry Nectar', '1 L', 19900, 'carton', ['#9b1b30', '#ffffff', '#1e1e1e'], 'Cherry nectar with a deep, rich flavour.', { sub: 'Cherry' }),
  p('juices', 'Dena', 'Dena Peach Nectar', '1 L', 14900, 'carton', ['#ffb26b', '#2f7d32', '#ffffff'], 'Peach nectar made in Uzbekistan.', { sub: 'Peach' }),
  p('juices', 'Dena', 'Dena Pomegranate Nectar', '1 L', 16900, 'carton', ['#b3122e', '#f6d36b', '#ffffff'], 'Pomegranate nectar with a sweet-tart taste.', { sub: 'Pomegranate' }),
  p('juices', 'Sandora', 'Sandora Multifruit', '0.95 L', 15900, 'carton', ['#ffcc00', '#e94e1b', '#ffffff'], 'Multifruit nectar with vitamins.', { sub: 'Multifruit' }),
  p('juices', 'J7', 'J7 Orange Juice', '0.97 L', 17900, 'carton', ['#ff9a1a', '#163f8a', '#ffffff'], 'Orange juice with pulp.', { sub: 'Orange' }),
  p('juices', 'Dena', 'Dena Apricot Nectar', '1 L', 14900, 'carton', ['#f6a531', '#2f7d32', '#ffffff'], 'Apricot nectar from Fergana valley apricots.', { sub: 'Apricot' }),

  // ───────────── Dairy ─────────────
  p('dairy', 'Toza Sut', 'Pasteurized Milk 3.2%', '1 L', 14500, 'carton', ['#ffffff', '#1d6fc4', '#7cc3ff'], 'Fresh pasteurized cow milk, 3.2% fat.', { sub: 'Milk 3.2%' }),
  p('dairy', 'Toza Sut', 'Pasteurized Milk 2.5%', '1 L', 13500, 'carton', ['#ffffff', '#38a3e0', '#bfe3ff'], 'Fresh pasteurized cow milk, 2.5% fat.', { sub: 'Milk 2.5%' }),
  p('dairy', 'Toza Sut', 'Kefir 2.5%', '1 L', 13900, 'carton', ['#ffffff', '#2c9b4c', '#bdf0c9'], 'Traditional fermented kefir, 2.5% fat.', { sub: 'Kefir' }),
  p('dairy', 'Toza Sut', 'Qatiq 3.2%', '0.5 L', 7900, 'bottle', ['#ffffff', '#2c6db5', '#fdfdfd'], 'Traditional Uzbek fermented milk drink.', { size: pet05, sub: 'Qatiq' }),
  p('dairy', 'Toza Sut', 'Ayran', '0.5 L', 6500, 'bottle', ['#f9fbff', '#1f8a70', '#ffffff'], 'Lightly salted yogurt drink.', { size: pet05, sub: 'Ayran' }),
  p('dairy', 'Danone', 'Strawberry Yogurt', '110 g', 5900, 'tub', ['#ffffff', '#e83a5b', '#1a4ea8'], 'Creamy strawberry yogurt, 2.9% fat.', { sub: 'Strawberry' }),
  p('dairy', 'Activia', 'Activia Natural Yogurt', '150 g', 7900, 'tub', ['#3fa535', '#ffffff', '#14592a'], 'Bio-yogurt with live cultures.', { sub: 'Natural' }),
  p('dairy', 'Toza Sut', 'Smetana 20%', '400 g', 12900, 'tub', ['#ffffff', '#1d6fc4', '#ffd23f'], 'Thick sour cream, 20% fat.', { size: [0.11, 0.085, 0.11], sub: 'Smetana 20%' }),
  p('dairy', 'Toza Sut', 'Tvorog 9%', '200 g', 11500, 'box', ['#ffffff', '#2463ae', '#f2c94c'], 'Fresh cottage cheese, 9% fat.', { size: [0.1, 0.045, 0.07], sub: 'Tvorog 9%' }),
  p('dairy', 'Président', 'Butter 82%', '180 g', 32900, 'box', ['#1a4ea8', '#ffffff', '#d4af37'], 'Premium French-style butter, 82% fat.', { size: [0.11, 0.035, 0.06], text: 'Président', sub: 'Butter 82%' }),
  p('dairy', 'Bozor Fresh', 'Gouda Cheese', '300 g', 48000, 'tray', ['#f5c542', '#ffffff', '#b07c0c'], 'Semi-hard Gouda cheese, sliced block.', { size: [0.16, 0.045, 0.11], sub: 'Gouda' }),
  p('dairy', 'Bozor Fresh', 'Eggs C1, 10 pcs', '10 pcs', 19900, 'box', ['#d9c4a0', '#7a5a2e', '#ffffff'], 'Farm chicken eggs, category C1, pack of 10.', { size: [0.24, 0.07, 0.11], sub: 'Eggs C1 ×10' }),

  // ───────────── Snacks ─────────────
  p('snacks', "Lay's", "Lay's Classic Salted", '150 g', 19900, 'bag', ['#ffcc00', '#e2231a', '#ffffff'], 'Thin, crispy potato chips with just the right amount of salt.', { sub: 'Classic Salted' }),
  p('snacks', "Lay's", "Lay's Sour Cream & Onion", '150 g', 19900, 'bag', ['#1f8f3a', '#ffcc00', '#ffffff'], 'Potato chips with sour cream and onion seasoning.', { sub: 'Sour Cream & Onion' }),
  p('snacks', "Lay's", "Lay's Crab", '150 g', 19900, 'bag', ['#e2231a', '#ffcc00', '#ffffff'], 'Potato chips with crab flavour.', { sub: 'Crab' }),
  p('snacks', "Lay's", "Lay's Cheese", '150 g', 19900, 'bag', ['#ff8c00', '#ffcc00', '#ffffff'], 'Potato chips with cheese flavour.', { sub: 'Cheese' }),
  p('snacks', 'Pringles', 'Pringles Original', '165 g', 32900, 'tube', ['#e2231a', '#ffffff', '#1a1a1a'], 'Stackable potato crisps in a resealable tube.', { sub: 'Original' }),
  p('snacks', 'Pringles', 'Pringles Sour Cream & Onion', '165 g', 32900, 'tube', ['#16a34a', '#ffffff', '#1a1a1a'], 'Sour cream & onion flavoured crisps.', { sub: 'Sour Cream & Onion' }),
  p('snacks', 'Cheetos', 'Cheetos Cheese', '85 g', 12900, 'bag', ['#ff7a00', '#ffd400', '#ffffff'], 'Crunchy corn snack with cheese flavour.', { size: [0.17, 0.24, 0.06], sub: 'Cheese' }),
  p('snacks', 'Doritos', 'Doritos Nacho Cheese', '100 g', 17900, 'bag', ['#d1131f', '#ffb400', '#ffffff'], 'Tortilla chips with nacho cheese seasoning.', { size: [0.18, 0.25, 0.06], sub: 'Nacho Cheese' }),
  p('snacks', 'Kirieshki', 'Rye Croutons Bacon', '40 g', 3900, 'bag', ['#7a3e1d', '#ffcc00', '#ffffff'], 'Crunchy rye bread croutons with bacon flavour.', { size: [0.12, 0.17, 0.035], sub: 'Bacon' }),
  p('snacks', 'Bozor', 'Salted Peanuts', '100 g', 9900, 'bag', ['#c8862a', '#1f4f99', '#ffffff'], 'Roasted salted peanuts.', { size: [0.13, 0.18, 0.04], sub: 'Peanuts' }),
  p('snacks', 'Bozor', 'Roasted Sunflower Seeds', '200 g', 6900, 'bag', ['#1d1d1d', '#ffcc00', '#ffffff'], 'Black roasted sunflower seeds — pista.', { size: [0.14, 0.22, 0.04], sub: 'Pista' }),
  p('snacks', 'Bozor', 'Salted Popcorn', '90 g', 8900, 'bag', ['#d81f26', '#ffffff', '#ffd400'], 'Ready-to-eat salted popcorn.', { size: [0.17, 0.25, 0.07], sub: 'Popcorn' }),

  // ───────────── Sweets ─────────────
  p('sweets', 'Snickers', 'Snickers Bar', '50 g', 8900, 'bar', ['#4a2a17', '#1e5fbf', '#ffffff'], 'Chocolate bar with peanuts, caramel and nougat.'),
  p('sweets', 'Mars', 'Mars Bar', '50 g', 8900, 'bar', ['#111111', '#e11b22', '#ffd400'], 'Milk chocolate bar with nougat and caramel.'),
  p('sweets', 'Twix', 'Twix Twin Bar', '55 g', 8900, 'bar', ['#c4161c', '#d4af37', '#ffffff'], 'Two crunchy biscuit fingers with caramel and milk chocolate.'),
  p('sweets', 'Bounty', 'Bounty Bar', '55 g', 8900, 'bar', ['#2b9fd8', '#ffffff', '#1f6b2f'], 'Tender coconut covered in milk chocolate.'),
  p('sweets', 'KitKat', 'KitKat 4 Finger', '41.5 g', 7900, 'bar', ['#e2231a', '#ffffff', '#e2231a'], 'Crispy wafer fingers covered in milk chocolate.'),
  p('sweets', 'Milka', 'Milka Alpine Milk Chocolate', '90 g', 19900, 'box', ['#7b5ea7', '#ffffff', '#4a2f7a'], 'Smooth Alpine milk chocolate tablet.', { size: [0.18, 0.09, 0.015], sub: 'Alpine Milk' }),
  p('sweets', 'Alpen Gold', 'Alpen Gold Hazelnut', '85 g', 14900, 'box', ['#1d4a9b', '#d4af37', '#ffffff'], 'Milk chocolate with hazelnuts.', { size: [0.17, 0.085, 0.015], sub: 'Hazelnut' }),
  p('sweets', 'Oreo', 'Oreo Original', '95 g', 9900, 'box', ['#0058a3', '#ffffff', '#111111'], 'Chocolate sandwich cookies with vanilla cream.', { size: [0.18, 0.06, 0.05], sub: 'Original' }),
  p('sweets', 'Ferrero', 'Ferrero Rocher T16', '200 g', 69900, 'box', ['#5a3a1c', '#d4af37', '#ffffff'], 'Fine hazelnut milk chocolates, 16 pieces.', { size: [0.24, 0.075, 0.12], text: 'Ferrero Rocher', sub: '16 pieces' }),
  p('sweets', 'Haribo', 'Haribo Goldbears', '200 g', 24900, 'bag', ['#ffd400', '#e2231a', '#1d4a9b'], 'Fruit gummy bears.', { size: [0.17, 0.23, 0.05], sub: 'Goldbears' }),
  p('sweets', 'Orion', 'Choco Pie, 12 pcs', '360 g', 29900, 'box', ['#d71920', '#ffffff', '#4b2a14'], 'Soft biscuit cakes with marshmallow, coated in chocolate.', { size: [0.27, 0.06, 0.18], text: 'Choco Pie', sub: '12 pieces' }),
  p('sweets', 'Bozor', 'Navat Crystal Sugar', '500 g', 22000, 'bag', ['#f3e3b3', '#8a5a1f', '#ffffff'], 'Traditional Uzbek crystal sugar — perfect with green tea.', { size: [0.15, 0.22, 0.05], sub: 'Navat' }),
  p('sweets', 'Bozor', 'Sesame Halva', '350 g', 16900, 'box', ['#e7c48a', '#6b3f12', '#ffffff'], 'Classic sesame halva.', { size: [0.13, 0.05, 0.09], sub: 'Halva' }),

  // ───────────── Bakery ─────────────
  p('bakery', 'Bozor Bakery', 'Tandir Non', '1 pc', 4000, 'flatbread', ['#c98a3d', '#f3d39a', '#7a4a1a'], 'Freshly baked Uzbek flatbread from the tandir oven.'),
  p('bakery', 'Bozor Bakery', 'Patir Non', '1 pc', 9000, 'flatbread', ['#b8742c', '#eec58a', '#6e3e12'], 'Rich layered patir bread baked with butter.', { size: [0.3, 0.05, 0.3] }),
  p('bakery', 'Bozor Bakery', 'French Baguette', '250 g', 6500, 'sausage', ['#d39b55', '#f3d39a', '#8a5420'], 'Crispy-crust French baguette.', { size: [0.55, 0.065, 0.075] }),
  p('bakery', 'Bozor Bakery', 'White Sandwich Loaf', '500 g', 5500, 'loaf', ['#d9a464', '#f6e2bd', '#9a6327'], 'Soft white bread loaf, sliced.'),
  p('bakery', 'Bozor Bakery', 'Rye Borodinsky Bread', '400 g', 7900, 'loaf', ['#4a2c1a', '#7a4f30', '#2a170b'], 'Dark rye bread with coriander.', { size: [0.22, 0.1, 0.1] }),
  p('bakery', 'Bozor Bakery', 'Butter Croissants, 6 pcs', '6 pcs', 24900, 'box', ['#f6e7cf', '#c07a2c', '#3b2412'], 'Flaky all-butter croissants.', { size: [0.25, 0.08, 0.16], sub: 'Croissants ×6' }),
  p('bakery', 'Bozor Bakery', 'Thin Lavash', '300 g', 6900, 'bag', ['#efe0bf', '#9c6a2a', '#ffffff'], 'Thin Armenian-style lavash flatbread.', { size: [0.22, 0.3, 0.03], sub: 'Lavash' }),

  // ───────────── Fruits ─────────────
  p('fruits', 'Farm', 'Bananas', 'per kg', 22900, 'banana', ['#f2cf3a', '#6b8e23', '#3b2a12'], 'Sweet ripe bananas from Ecuador.', KG),
  p('fruits', 'Farm', 'Red Apples', 'per kg', 16900, 'round', ['#b5162b', '#f0c33c', '#4a7a1e'], 'Crisp red apples from Namangan orchards.', KG),
  p('fruits', 'Farm', 'Green Apples Semerenko', 'per kg', 18900, 'round', ['#8cc63f', '#d7e86a', '#4a7a1e'], 'Tart green Semerenko apples.', KG),
  p('fruits', 'Farm', 'Oranges', 'per kg', 24900, 'round', ['#f7861c', '#f9a845', '#3d6b1f'], 'Juicy navel oranges.', { ...KG, size: [0.085, 0.082, 0.085] }),
  p('fruits', 'Farm', 'Mandarins', 'per kg', 26900, 'round', ['#ff8a1f', '#ffb04a', '#3d6b1f'], 'Sweet seedless mandarins.', { ...KG, size: [0.062, 0.05, 0.062] }),
  p('fruits', 'Farm', 'Lemons', 'per kg', 29900, 'round', ['#f6dc2a', '#fff07a', '#3d6b1f'], 'Fragrant lemons.', { ...KG, size: [0.06, 0.075, 0.06] }),
  p('fruits', 'Farm', 'Pomegranates', 'per kg', 27900, 'round', ['#a3122a', '#d84a4a', '#5a1a12'], 'Ruby-red pomegranates from Surxondaryo.', { ...KG, size: [0.1, 0.095, 0.1] }),
  p('fruits', 'Farm', 'Persimmons (Xurmo)', 'per kg', 14900, 'round', ['#ff7b00', '#ffa83a', '#3d6b1f'], 'Sweet winter persimmons.', { ...KG, size: [0.08, 0.06, 0.08] }),
  p('fruits', 'Farm', 'Green Grapes Husayni', 'per kg', 32900, 'grapes', ['#b8cf5a', '#d9e68a', '#6b5a2a'], 'Long, sweet Husayni grapes.', KG),
  p('fruits', 'Farm', 'Pears', 'per kg', 21900, 'round', ['#c9c63a', '#e3dc6c', '#5a4a1a'], 'Juicy autumn pears.', { ...KG, size: [0.075, 0.1, 0.075] }),
  p('fruits', 'Farm', 'Kiwi', 'per kg', 34900, 'round', ['#7a5a32', '#9a7a4a', '#4a3518'], 'Kiwi fruit rich in vitamin C.', { ...KG, size: [0.055, 0.065, 0.055] }),

  // ───────────── Vegetables ─────────────
  p('vegetables', 'Farm', 'Tomatoes', 'per kg', 19900, 'round', ['#e0301e', '#ff5a3c', '#2f6b1f'], 'Ripe greenhouse tomatoes.', { ...KG, size: [0.075, 0.065, 0.075] }),
  p('vegetables', 'Farm', 'Cucumbers', 'per kg', 17900, 'long', ['#2f7d32', '#5aa04a', '#1f4f1f'], 'Crunchy short cucumbers.', { ...KG, size: [0.17, 0.042, 0.042] }),
  p('vegetables', 'Farm', 'Potatoes', 'per kg', 6900, 'round', ['#c8a26b', '#d9b98a', '#6a4a22'], 'All-purpose potatoes.', { ...KG, size: [0.08, 0.06, 0.07] }),
  p('vegetables', 'Farm', 'Onions', 'per kg', 4900, 'round', ['#c87a2a', '#e0a050', '#6a3a12'], 'Golden onions — essential for plov.', { ...KG, size: [0.075, 0.07, 0.075] }),
  p('vegetables', 'Farm', 'Yellow Carrots', 'per kg', 5900, 'cone', ['#f5b20a', '#ffd04a', '#3f7a1e'], 'Yellow carrots, the secret of a proper plov.', KG),
  p('vegetables', 'Farm', 'Red Carrots', 'per kg', 5500, 'cone', ['#f06a0a', '#ff9040', '#3f7a1e'], 'Sweet orange carrots.', KG),
  p('vegetables', 'Farm', 'White Cabbage', 'per kg', 4500, 'round', ['#b9d68a', '#dceab8', '#5a7a2a'], 'Fresh white cabbage.', { ...KG, size: [0.19, 0.17, 0.19] }),
  p('vegetables', 'Farm', 'Bell Peppers', 'per kg', 26900, 'round', ['#e8261c', '#ffcc00', '#2f6b1f'], 'Sweet bell peppers.', { ...KG, size: [0.08, 0.09, 0.08] }),
  p('vegetables', 'Farm', 'Eggplants', 'per kg', 15900, 'long', ['#3a1a4a', '#5a2a6a', '#2f5a1f'], 'Glossy purple eggplants.', { ...KG, size: [0.2, 0.07, 0.07] }),
  p('vegetables', 'Farm', 'Garlic', 'per kg', 39900, 'round', ['#f2ece0', '#d8c8e0', '#8a7a6a'], 'Aromatic local garlic.', { ...KG, size: [0.05, 0.045, 0.05] }),
  p('vegetables', 'Farm', 'Fresh Dill, bunch', '1 bunch', 3000, 'greens', ['#3f8f2a', '#6ab04a', '#2a5a1a'], 'Fresh dill bunch.'),
  p('vegetables', 'Farm', 'Green Radish (Turp)', 'per kg', 7900, 'round', ['#8fbf5a', '#e8f0d0', '#3f6b1f'], 'Margelan green radish.', { ...KG, size: [0.085, 0.09, 0.085] }),

  // ───────────── Meat ─────────────
  p('meat', 'Bozor Butcher', 'Beef Tenderloin', '1 kg', 145000, 'tray', ['#9e1f24', '#e8d0c8', '#ffffff'], 'Premium beef tenderloin, chilled.', KG),
  p('meat', 'Bozor Butcher', "Beef (Mol go'shti) on bone", '1 kg', 112000, 'tray', ['#a8262a', '#f0dcd2', '#ffffff'], 'Fresh local beef for plov and shurpa.', KG),
  p('meat', 'Bozor Butcher', "Lamb (Qo'y go'shti)", '1 kg', 125000, 'tray', ['#b43a3a', '#f4e4da', '#ffffff'], 'Fresh lamb from local farms.', KG),
  p('meat', 'Bozor Butcher', 'Whole Chicken', '≈1.6 kg', 36900, 'tray', ['#f0c8a0', '#fff1e0', '#ffffff'], 'Chilled whole broiler chicken.', { ...KG, size: [0.26, 0.09, 0.18] }),
  p('meat', 'Bozor Butcher', 'Chicken Breast Fillet', '1 kg', 54900, 'tray', ['#f3c2b0', '#fff0e8', '#ffffff'], 'Skinless chicken breast fillet.', KG),
  p('meat', 'Bozor Butcher', 'Ground Beef', '500 g', 58000, 'tray', ['#b7322f', '#e8b0a0', '#ffffff'], 'Freshly minced beef.', { size: [0.18, 0.05, 0.13] }),
  p('meat', 'Bozor Deli', 'Kazy Horse Sausage', '1 kg', 185000, 'sausage', ['#5a1a1a', '#e8d0b0', '#ffffff'], 'Traditional Uzbek horse meat sausage.', { ...KG, size: [0.32, 0.065, 0.065] }),
  p('meat', 'Bozor Deli', 'Doktorskaya Sausage', '400 g', 38900, 'sausage', ['#e8a0a0', '#d04040', '#ffffff'], 'Classic boiled sausage.', { size: [0.24, 0.07, 0.07] }),
  p('meat', 'Bozor Fish', 'Salmon Fillet', '1 kg', 189000, 'tray', ['#f08a5a', '#ffd0b0', '#ffffff'], 'Chilled Atlantic salmon fillet.', KG),

  // ───────────── Grocery ─────────────
  p('grocery', 'Bozor', 'Devzira Rice', '1 kg', 29900, 'bag', ['#f4ead0', '#b8322a', '#5a3a12'], 'Premium Devzira rice from Fergana — the king of plov rice.', { size: [0.15, 0.24, 0.07], sub: 'Devzira' }),
  p('grocery', 'Bozor', 'Lazer Rice', '1 kg', 21900, 'bag', ['#ffffff', '#1d6f3a', '#d4af37'], 'Long-grain Lazer rice.', { size: [0.15, 0.24, 0.07], sub: 'Lazer' }),
  p('grocery', 'Bozor', 'Buckwheat', '900 g', 17900, 'bag', ['#7a4a1d', '#f3e3c0', '#ffffff'], 'Roasted buckwheat groats.', { size: [0.15, 0.22, 0.06], sub: 'Buckwheat' }),
  p('grocery', 'Barilla', 'Spaghetti n.5', '450 g', 21900, 'box', ['#1d4a9b', '#ffffff', '#e2231a'], 'Italian durum wheat spaghetti.', { size: [0.07, 0.29, 0.035], sub: 'Spaghetti n.5' }),
  p('grocery', 'Makfa', 'Makfa Penne', '450 g', 12900, 'bag', ['#ffffff', '#c8102e', '#1d4a9b'], 'Durum wheat penne pasta.', { size: [0.13, 0.22, 0.05], sub: 'Penne' }),
  p('grocery', 'Oltin Don', 'Sunflower Oil', '1 L', 23900, 'bottle', ['#f2c230', '#0f5a2a', '#ffffff'], 'Refined deodorized sunflower oil.', { size: pet1, sub: 'Sunflower Oil' }),
  p('grocery', 'Oltin Don', 'Cottonseed Oil', '1 L', 26900, 'bottle', ['#e0a020', '#7a1a12', '#ffffff'], 'Refined cottonseed oil — traditional for Uzbek plov.', { size: pet1, sub: 'Cottonseed Oil' }),
  p('grocery', 'Bozor', 'White Sugar', '1 kg', 13900, 'bag', ['#ffffff', '#1d5fbf', '#bcd7ff'], 'Granulated white sugar.', { size: [0.13, 0.2, 0.07], sub: 'Sugar' }),
  p('grocery', 'Bozor', 'Wheat Flour Premium', '2 kg', 16900, 'bag', ['#fbf3e0', '#c8102e', '#d4af37'], 'Premium grade wheat flour.', { size: [0.18, 0.3, 0.08], sub: 'Flour' }),
  p('grocery', 'Bozor', 'Iodized Salt', '1 kg', 2900, 'box', ['#1d5fbf', '#ffffff', '#ffffff'], 'Fine iodized table salt.', { size: [0.11, 0.16, 0.05], sub: 'Salt' }),
  p('grocery', 'Ahmad Tea', 'Ahmad English Breakfast, 100 bags', '200 g', 39900, 'box', ['#8a1c24', '#d4af37', '#ffffff'], 'Black tea, 100 tea bags.', { size: [0.15, 0.13, 0.08], text: 'Ahmad Tea', sub: 'English Breakfast' }),
  p('grocery', 'Bozor', 'Green Tea No. 95', '100 g', 9900, 'box', ['#1f7a3a', '#f3e3a0', '#ffffff'], 'Classic Uzbek green tea No. 95.', { size: [0.09, 0.13, 0.05], sub: 'Green Tea 95' }),
  p('grocery', 'Nescafé', 'Nescafé Gold', '95 g', 79900, 'jar', ['#1a1a1a', '#d4af37', '#ffffff'], 'Freeze-dried instant coffee.', { size: [0.085, 0.14, 0.085], sub: 'Gold' }),
  p('grocery', 'Heinz', 'Tomato Ketchup', '570 g', 24900, 'bottle', ['#c8102e', '#ffffff', '#2f7d32'], 'Thick and rich tomato ketchup.', { size: [0.07, 0.21, 0.07], sub: 'Tomato Ketchup' }),
  p('grocery', 'Bozor', 'Mayonnaise 67%', '400 g', 15900, 'jar', ['#fff8e0', '#1d5fbf', '#ffd23f'], 'Classic Provençal mayonnaise.', { size: [0.085, 0.11, 0.085], sub: 'Mayonnaise' }),
  p('grocery', 'Bozor', 'Tomato Paste', '400 g', 15900, 'jar', ['#c8102e', '#2f7d32', '#ffffff'], 'Concentrated tomato paste.', { size: [0.08, 0.1, 0.08], sub: 'Tomato Paste' }),
  p('grocery', 'Bozor', 'Chickpeas (Noxat)', '800 g', 18900, 'bag', ['#e8c98a', '#7a4a1d', '#ffffff'], 'Dried chickpeas for plov and salads.', { size: [0.14, 0.22, 0.06], sub: 'Noxat' }),

  // ───────────── Household ─────────────
  p('household', 'Ariel', 'Ariel Washing Powder Automat', '1.5 kg', 54900, 'box', ['#0a7a3e', '#ffffff', '#e2231a'], 'Concentrated washing powder for automatic machines.', { size: [0.2, 0.28, 0.1], sub: 'Automat' }),
  p('household', 'Persil', 'Persil Color Gel', '1.3 L', 74900, 'jug', ['#6a2a9a', '#ffffff', '#e2231a'], 'Liquid laundry gel for coloured fabrics.', { size: [0.14, 0.26, 0.09], sub: 'Color Gel' }),
  p('household', 'Fairy', 'Fairy Lemon Dish Liquid', '450 ml', 18900, 'bottle', ['#ffe600', '#1d7a3a', '#ffffff'], 'Dishwashing liquid with lemon scent.', { size: [0.07, 0.22, 0.07], sub: 'Lemon' }),
  p('household', 'Domestos', 'Domestos Bleach Gel', '1 L', 25900, 'jug', ['#1d4a9b', '#ffffff', '#e2231a'], 'Thick bleach gel, kills 99.9% of germs.', { size: [0.1, 0.27, 0.07], sub: 'Bleach' }),
  p('household', 'Zewa', 'Toilet Paper, 8 rolls', '8 rolls', 39900, 'pack', ['#ffffff', '#1d5fbf', '#7cc3ff'], 'Soft 2-ply toilet paper.', { sub: '8 rolls · 2-ply' }),
  p('household', 'Zewa', 'Paper Towels, 2 rolls', '2 rolls', 18900, 'pack', ['#ffffff', '#2c9b4c', '#bdf0c9'], 'Absorbent kitchen paper towels.', { size: [0.24, 0.24, 0.12], sub: 'Kitchen Towels' }),
  p('household', 'Colgate', 'Colgate Total Toothpaste', '100 ml', 16900, 'box', ['#d71920', '#ffffff', '#1d4a9b'], 'Toothpaste for complete oral care.', { size: [0.2, 0.045, 0.04], sub: 'Total' }),
  p('household', 'Head & Shoulders', 'Anti-Dandruff Shampoo', '400 ml', 49900, 'bottle', ['#1d4a9b', '#ffffff', '#00a0e0'], 'Anti-dandruff shampoo, classic clean.', { size: [0.08, 0.24, 0.08], sub: 'Classic Clean' }),
  p('household', 'Dove', 'Dove Beauty Cream Bar, 4 pcs', '4×90 g', 24900, 'box', ['#ffffff', '#1d3a7a', '#d4af37'], 'Moisturising beauty bars.', { size: [0.2, 0.05, 0.13], sub: 'Beauty Bar ×4' }),
  p('household', 'Bozor', 'Garbage Bags 60 L, 20 pcs', '20 pcs', 9900, 'box', ['#1a1a1a', '#ffd23f', '#ffffff'], 'Strong garbage bags with ties.', { size: [0.12, 0.12, 0.07], sub: 'Bags 60 L' }),
  p('household', 'Fairy', 'Fairy Platinum Capsules', '27 pcs', 89900, 'box', ['#1a1a1a', '#d4af37', '#1d7a3a'], 'Dishwasher capsules, all-in-one.', { size: [0.2, 0.18, 0.11], sub: 'Platinum ×27' }),
  // Appended (not inserted beside Red Bull) so earlier product ids, which carry a sequence number, stay stable for saved carts.
  p('drinks', 'Monster Energy', 'Monster Energy Ultra', '0.5 L', 17900, 'can', ['#e6eaed', '#16181a', '#6cc4de'], 'Zero-sugar energy drink with a light, crisp citrus taste. 500 ml can.', { size: can05, text: 'MONSTER', sub: 'Energy · Ultra · Zero Sugar' }),
]

export const PRODUCT_BY_ID: Record<string, Product> = Object.fromEntries(PRODUCTS.map((x) => [x.id, x]))

export const STORE_INFO = {
  name: 'Bozor Market',
  tagline: 'Fresh groceries, a walk away',
  address: "Amir Temur ko'chasi 108, Yunusobod, Tashkent",
  hours: 'Every day · 07:00 – 23:00',
  phone: '+998 71 200 00 00',
  deliveryZone: 'Delivery across Tashkent city',
}

export function formatUZS(value: number): string {
  return `${Math.round(value).toLocaleString('ru-RU').replace(/ |,/g, ' ')} so'm`
}

export function unitLabel(p: Product): string {
  return p.unit === 'kg' ? '/ kg' : ''
}
