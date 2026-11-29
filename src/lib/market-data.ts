
import { supabase } from './supabase'

export type Mandi = {
  id: string
  name: string
  location: string | null
  latitude: number | null
  longitude: number | null
}

export type MarketZone = {
  id: string
  name: string | null
  latitude: number | null
  longitude: number | null
  zone_type: 'hot' | 'cold'
  intensity: number
}

export type MarketPrice = {
  mandi_id: string
  crop_id: string
  min_price: number | null
  max_price: number | null
  modal_price: number | null
  recorded_at: string
}

export async function getMarketData() {
  const [mandis, zones, crops, prices] = await Promise.all([
    supabase.from('mandis').select('*'),
    supabase.from('market_zones').select('*'),
    supabase.from('crops').select('*'),
    supabase.from('market_prices').select('*')
  ])

  const error = mandis.error || zones.error || crops.error || prices.error

  if (error) {
    throw new Error(error.message)
  }

  return {
    mandis: (mandis.data || []) as Mandi[],
    zones: (zones.data || []) as MarketZone[],
    crops: crops.data || [],
    prices: (prices.data || []) as MarketPrice[]
  }
}
