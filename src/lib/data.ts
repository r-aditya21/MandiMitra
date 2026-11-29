// ALL DATA BELOW IS SIMULATED DEMO DATA — not live market information.
export type CropId = 'onion' | 'tomato' | 'wheat' | 'soybean' | 'potato'
export type Demand = 'hot' | 'mid' | 'cold'

export const CROPS: Record<CropId, { en: string; hi: string; base: number; unit: string }> = {
  onion: { en: 'Onion', hi: 'प्याज़', base: 1800, unit: 'q' },
  tomato: { en: 'Tomato', hi: 'टमाटर', base: 1500, unit: 'q' },
  wheat: { en: 'Wheat', hi: 'गेहूँ', base: 2650, unit: 'q' },
  soybean: { en: 'Soybean', hi: 'सोयाबीन', base: 4700, unit: 'q' },
  potato: { en: 'Potato', hi: 'आलू', base: 1900, unit: 'q' },
}

export type Mandi = {
  id: string
  name: string
  lat: number
  lng: number
  factor: number
  demand: Demand
  updated: string
  km: number
  arrivals: string
}

export const ME: [number, number] = [18.51, 73.52]

const rad = (x: number) => (x * Math.PI) / 180
export const distKm = (a: [number, number], b: [number, number]) => {
  const h =
    Math.sin(rad(b[0] - a[0]) / 2) ** 2 +
    Math.cos(rad(a[0])) * Math.cos(rad(b[0])) * Math.sin(rad(b[1] - a[1]) / 2) ** 2
  return 12742 * Math.asin(Math.sqrt(h))
}

const raw: Omit<Mandi, 'km'>[] = [
  { id: 'paud', name: 'Paud Mandi, Mulshi', lat: 18.52, lng: 73.62, factor: 0.97, demand: 'mid', updated: '25m ago', arrivals: '420 q' },
  { id: 'pune', name: 'Pune APMC (Gultekdi)', lat: 18.5, lng: 73.86, factor: 1.06, demand: 'hot', updated: '12m ago', arrivals: '3,850 q' },
  { id: 'pim', name: 'Pimpri-Chinchwad', lat: 18.62, lng: 73.8, factor: 1.01, demand: 'mid', updated: '40m ago', arrivals: '1,120 q' },
  { id: 'bar', name: 'Baramati APMC', lat: 18.15, lng: 74.58, factor: 1.03, demand: 'hot', updated: '1h ago', arrivals: '2,400 q' },
  { id: 'sas', name: 'Saswad', lat: 18.35, lng: 74.03, factor: 0.95, demand: 'cold', updated: '2h ago', arrivals: '310 q' },
  { id: 'nar', name: 'Narayangaon', lat: 19.12, lng: 73.97, factor: 0.93, demand: 'cold', updated: '3h ago', arrivals: '690 q' },
]

export const MANDIS: Mandi[] = raw.map((m) => ({
  ...m,
  km: Math.round(distKm(ME, [m.lat, m.lng])),
}))

export const priceOf = (c: CropId, m: Mandi) => {
  const modal = Math.round((CROPS[c].base * m.factor) / 10) * 10
  const min = Math.round((modal * 0.88) / 10) * 10
  const max = Math.round((modal * 1.12) / 10) * 10
  const deltaPct = Math.round(((modal - CROPS[c].base) / CROPS[c].base) * 100)
  return { modal, min, max, deltaPct }
}

export const trend = (c: CropId, m: Mandi) => {
  const p = priceOf(c, m).modal
  const w = [-0.05, -0.03, -0.04, -0.01, 0.02, 0.01, 0]
  return w.map((x, i) => ({
    day: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'][i],
    price: Math.round((p * (1 + x)) / 10) * 10,
  }))
}

export const HOT: [number, number, number][] = [
  [18.5, 73.86, 11000],
  [18.62, 73.8, 7000],
  [18.15, 74.58, 12000],
]

export const COLD: [number, number, number][] = [
  [19.12, 73.97, 10000],
  [18.35, 74.03, 9000],
  [18.7, 73.3, 8000],
]

export type Group = {
  id: number
  name: string
  members: number
  qty: number
  target: number
  crop: CropId
  joined: boolean
  hub: string
}

export const GROUPS: Group[] = [
  { id: 1, name: 'Mulshi Onion Growers', members: 24, qty: 180, target: 250, crop: 'onion', joined: false, hub: 'Paud Hub' },
  { id: 2, name: 'Baramati Soybean Collective', members: 41, qty: 520, target: 600, crop: 'soybean', joined: false, hub: 'Baramati Yard' },
  { id: 3, name: 'Paud Valley Tomato Group', members: 17, qty: 95, target: 150, crop: 'tomato', joined: true, hub: 'Mulshi Cold Chain' },
  { id: 4, name: 'Saswad Potato Farmers', members: 29, qty: 240, target: 300, crop: 'potato', joined: false, hub: 'Saswad Gate' },
]

export type Offer = {
  by: string
  amt: number
  status: 'new' | 'accepted' | 'rejected'
}

export type Lot = {
  id: number
  crop: CropId
  qty: number
  quality: string
  loc: string
  ask: number
  own: boolean
  seller: string
  offers: Offer[]
}

export const LOTS: Lot[] = [
  {
    id: 1,
    crop: 'onion',
    qty: 30,
    quality: 'Grade A',
    loc: 'Paud, Mulshi',
    ask: 1900,
    own: true,
    seller: 'Ramesh Patil (You)',
    offers: [
      { by: 'Shree Traders, Pune', amt: 1840, status: 'new' },
      { by: 'Kale & Sons', amt: 1780, status: 'new' },
    ],
  },
  { id: 2, crop: 'wheat', qty: 50, quality: 'Grade B', loc: 'Baramati', ask: 2700, own: false, seller: 'Suresh Jagtap', offers: [] },
  { id: 3, crop: 'potato', qty: 40, quality: 'Grade A', loc: 'Saswad', ask: 2000, own: false, seller: 'Dnyaneshwar Shinde', offers: [] },
  { id: 4, crop: 'soybean', qty: 80, quality: 'FAQ', loc: 'Narayangaon', ask: 4800, own: false, seller: 'Mahesh Pawar', offers: [] },
]

export type Profile = {
  name: string
  village: string
  farmAcres: number
  crops: CropId[]
}

export const PROFILE: Profile = {
  name: 'Ramesh Patil',
  village: 'Paud, Mulshi',
  farmAcres: 6.5,
  crops: ['onion', 'tomato'],
}

export const ALERTS = [
  { id: 1, titleEn: 'Onion demand surging at Pune APMC', titleHi: 'पुणे APMC में प्याज़ की मांग बढ़ रही है', time: '12m ago', tone: 'hot' as Demand },
  { id: 2, titleEn: 'Paud Valley Tomato Group reached 63% target', titleHi: 'पौड वैली टमाटर समूह 63% लक्ष्य पर पहुँचा', time: '1h ago', tone: 'mid' as Demand },
  { id: 3, titleEn: 'New buyer offer ₹1,840/q on your Onion lot', titleHi: 'आपके प्याज़ लॉट पर ₹1,840/क्विंटल का नया प्रस्ताव', time: '2h ago', tone: 'hot' as Demand },
]

export const inr = (n: number) => '₹' + Math.round(n).toLocaleString('en-IN')
