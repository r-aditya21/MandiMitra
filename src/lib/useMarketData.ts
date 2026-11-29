
'use client'

import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { CROPS, CropId, Demand, ME, distKm } from '@/lib/data'

export type MarketPrice = {
  min: number
  max: number
  modal: number
  recordedAt: string
}

export type MarketMandi = {
  id: string
  name: string
  location: string
  lat: number
  lng: number
  km: number
  demand: Demand
  updated: string
  location_accuracy?: 'exact' | 'approximate' | null
  prices: Partial<Record<CropId, MarketPrice>>
}

export type MarketZone = {
  id: string
  name: string
  lat: number
  lng: number
  zone_type: 'hot' | 'cold'
  intensity: number
}

export function useMarketData() {
  const [mandis, setMandis] = useState<MarketMandi[]>([])
  const [zones, setZones] = useState<MarketZone[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false

    async function fetchMarketData() {
      setLoading(true)
      setError(null)

      const [mandiRes, zoneRes, cropRes, priceRes] =
        await Promise.all([
          supabase
            .from('mandis')
            .select('id, name, location, latitude, longitude, location_accuracy'),

          supabase
            .from('market_zones')
            .select('id, name, latitude, longitude, zone_type, intensity'),

          supabase
            .from('crops')
            .select('id, name'),

          supabase
            .from('market_prices')
            .select('id, mandi_id, crop_id, min_price, max_price, modal_price, recorded_at')
            .order('recorded_at', { ascending: false }),
        ])

      const queryError =
        mandiRes.error || zoneRes.error ||
        cropRes.error || priceRes.error

      if (queryError) {
        if (!cancelled) {
          setError(queryError.message)
          setLoading(false)
        }
        return
      }

      const cropNames = new Map<string, CropId>()

      for (const crop of cropRes.data ?? []) {
        const key = crop.name.toLowerCase() as CropId

        if (key in CROPS) {
          cropNames.set(crop.id, key)
        }
      }

      const priceMap = new Map<
        string,
        Partial<Record<CropId, MarketPrice>>
      >()

      for (const row of priceRes.data ?? []) {
        const cropKey = cropNames.get(row.crop_id)
        if (!cropKey) continue

        const existing = priceMap.get(row.mandi_id) ?? {}

        if (!existing[cropKey]) {
          existing[cropKey] = {
            min: Number(row.min_price),
            max: Number(row.max_price),
            modal: Number(row.modal_price),
            recordedAt: row.recorded_at,
          }
        }

        priceMap.set(row.mandi_id, existing)
      }

      const mappedZones: MarketZone[] =
        (zoneRes.data ?? [])
          .filter((z) =>
            z.latitude != null &&
            z.longitude != null &&
            Number.isFinite(Number(z.latitude)) &&
            Number.isFinite(Number(z.longitude))
          )
          .map((z) => ({
            id: z.id,
            name: z.name ?? '',
            lat: Number(z.latitude),
            lng: Number(z.longitude),
            zone_type: z.zone_type,
            intensity: Number(z.intensity ?? 0),
          }))

      const mappedMandis: MarketMandi[] =
        (mandiRes.data ?? [])
          .filter((m) =>
            m.latitude != null &&
            m.longitude != null &&
            Number.isFinite(Number(m.latitude)) &&
            Number.isFinite(Number(m.longitude))
          )
          .map((m) => {
            const lat = Number(m.latitude)
            const lng = Number(m.longitude)

            const nearestZone = mappedZones
              .map((z) => ({
                zone: z,
                distance: distKm([lat, lng], [z.lat, z.lng]),
              }))
              .sort((a, b) => a.distance - b.distance)[0]

            const prices = priceMap.get(m.id) ?? {}

            const latestPrice = Object.values(prices)
              .filter((p): p is MarketPrice => !!p)
              .sort((a, b) =>
                new Date(b.recordedAt).getTime() -
                new Date(a.recordedAt).getTime()
              )[0]

            let updated = 'No price update'

            if (latestPrice) {
              const minutes = Math.floor(
                (Date.now() -
                  new Date(latestPrice.recordedAt).getTime()) /
                  60000
              )

              updated = minutes < 60
                ? `${Math.max(1, minutes)}m ago`
                : minutes < 1440
                  ? `${Math.floor(minutes / 60)}h ago`
                  : new Date(latestPrice.recordedAt)
                      .toLocaleDateString()
            }

            return {
              id: m.id,
              name: m.name,
              location: m.location ?? '',
              lat,
              lng,
              km: Math.round(distKm(ME, [lat, lng])),
              demand:
                nearestZone && nearestZone.distance <= 30
                  ? nearestZone.zone.zone_type
                  : 'mid',
              updated,
              location_accuracy: m.location_accuracy ?? null,
              prices,
            }
          })

      if (!cancelled) {
        setMandis(mappedMandis)
        setZones(mappedZones)
        setLoading(false)
      }
    }

    fetchMarketData()

    return () => {
      cancelled = true
    }
  }, [])

  return { mandis, zones, loading, error }
}
