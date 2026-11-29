
'use client'

import { useEffect, useState, useCallback } from 'react'
import {
  MapContainer,
  TileLayer,
  Circle,
  Marker,
  Popup,
} from 'react-leaflet'
import L from 'leaflet'
import {
  Plus,
  Minus,
  LocateFixed,
  Flame,
  Snowflake,
} from 'lucide-react'

import { CropId, inr } from '@/lib/data'
import { MarketMandi, MarketZone } from '@/lib/useMarketData'

const meIcon = L.divIcon({
  className: '',
  html: `
    <div class="me-wrap">
      <div class="me-ring"></div>
      <div class="me-core"></div>
    </div>
  `,
  iconSize: [18, 18],
  iconAnchor: [9, 9],
})

const dotColor = {
  hot: '#ef4444',
  mid: '#d97706',
  cold: '#3b82f6',
}

type MandiWithAccuracy = MarketMandi & {
  location_accuracy?: 'exact' | 'approximate' | null
}

export default function MapView({
  selected,
  onSelect,
  crop,
  mandis,
  zones,
  hot,
  cold,
  setHot,
  setCold,
  hotLabel,
  coldLabel,
}: {
  selected: string
  onSelect: (m: MarketMandi) => void
  crop: CropId
  mandis: MarketMandi[]
  zones: MarketZone[]
  hot: boolean
  cold: boolean
  setHot: (v: boolean) => void
  setCold: (v: boolean) => void
  hotLabel: string
  coldLabel: string
}) {
  const [map, setMap] = useState<L.Map | null>(null)

  const [userLocation, setUserLocation] =
    useState<[number, number] | null>(null)

  const [locationError, setLocationError] =
    useState<string | null>(null)

  // Only render mandis with valid coordinates
  const mappedMandis = mandis.filter((m) =>
    Number.isFinite(m.lat) &&
    Number.isFinite(m.lng) &&
    m.lat >= -90 &&
    m.lat <= 90 &&
    m.lng >= -180 &&
    m.lng <= 180
  )

  const locateUser = useCallback(() => {
    if (!navigator.geolocation) {
      setLocationError(
        'Geolocation is not supported by your browser.'
      )
      return
    }

    setLocationError(null)

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const coords: [number, number] = [
          position.coords.latitude,
          position.coords.longitude,
        ]

        setUserLocation(coords)
        map?.flyTo(coords, 14, { duration: 0.8 })
      },
      (error) => {
        console.error('Location error details:', {
          code: error.code,
          message: error.message,
        })

        if (error.code === 1) {
          setLocationError(
            'Location permission denied. Please allow location access.'
          )
        } else if (error.code === 2) {
          setLocationError(
            'Your current location is unavailable.'
          )
        } else {
          setLocationError(
            'Location request timed out. Please try again.'
          )
        }
      },
      {
        enableHighAccuracy: true,
        timeout: 15000,
        maximumAge: 0,
      }
    )
  }, [map])

  useEffect(() => {
    if (map) locateUser()
  }, [map, locateUser])

  useEffect(() => {
    const selectedMandi = mappedMandis.find(
      (m) => m.id === selected
    )

    if (map && selectedMandi) {
      map.flyTo(
        [selectedMandi.lat, selectedMandi.lng],
        10,
        { duration: 0.65 }
      )
    }
  }, [selected, map, mandis])

  return (
    <div className="absolute inset-0">
      <MapContainer
        ref={setMap}
        center={[18.52, 73.78]}
        zoom={9}
        zoomControl={false}
        attributionControl={true}
        className="h-full w-full"
      >
        <TileLayer
          url={`https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png?key=${process.env.NEXT_PUBLIC_CARTO_API_KEY}`}
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>'
        />

        {/* Hot Zones */}
        {hot &&
          zones
            .filter((z) => z.zone_type === 'hot')
            .map((z) => (
              <Circle
                key={z.id}
                center={[z.lat, z.lng]}
                radius={Math.max(
                  1500,
                  Math.min(12000, z.intensity * 100)
                )}
                pathOptions={{
                  stroke: false,
                  fillColor: '#f97316',
                  fillOpacity: 0.25,
                }}
              />
            ))}

        {/* Cold Zones */}
        {cold &&
          zones
            .filter((z) => z.zone_type === 'cold')
            .map((z) => (
              <Circle
                key={z.id}
                center={[z.lat, z.lng]}
                radius={Math.max(
                  1500,
                  Math.min(12000, z.intensity * 100)
                )}
                pathOptions={{
                  stroke: false,
                  fillColor: '#3b82f6',
                  fillOpacity: 0.25,
                }}
              />
            ))}

        {/* User Location */}
        {userLocation && (
          <>
            <Circle
              center={userLocation}
              radius={30}
              pathOptions={{
                stroke: false,
                fillColor: '#2563eb',
                fillOpacity: 0.12,
              }}
            />
            <Marker position={userLocation} icon={meIcon} />
          </>
        )}

        {/* Mandi Markers */}
        {mappedMandis.map((m) => {
          const price = m.prices[crop]
          const isSel = m.id === selected

          const accuracy = (
            m as MandiWithAccuracy
          ).location_accuracy

          const isApproximate = accuracy === 'approximate'
          const borderColor =
            isApproximate ? '#d97706' : '#16a34a'

          const accuracyLabel =
            accuracy === 'exact'
              ? 'Exact APMC location'
              : accuracy === 'approximate'
                ? 'Approximate town-centre location'
                : 'Location accuracy not recorded'

          const badgeIcon = L.divIcon({
            className: '',
            html: `
              <div
                class="price-pin ${m.demand} ${isSel ? 'selected' : ''}"
                title="${accuracyLabel}"
                style="
                  border: 2px ${isApproximate ? 'dashed' : 'solid'} ${borderColor};
                  box-sizing: border-box;
                "
              >
                <span
                  class="pin-dot"
                  style="background:${dotColor[m.demand]}"
                ></span>
                ${price ? inr(price.modal) : '—'}
              </div>
            `,
            iconSize: [0, 0],
          })

          return (
            <Marker
              key={m.id}
              position={[m.lat, m.lng]}
              icon={badgeIcon}
              eventHandlers={{
                click: () => onSelect(m),
              }}
            >
              <Popup>
                <div className="min-w-[150px]">
                  <div className="font-bold text-sm">
                    {m.name}
                  </div>

                  <div className="text-xs mt-1">
                    {accuracyLabel}
                  </div>

                  <div className="text-xs mt-1 font-semibold">
                    {price
                      ? `Modal price: ${inr(price.modal)}`
                      : 'Price unavailable'}
                  </div>
                </div>
              </Popup>
            </Marker>
          )
        })}
      </MapContainer>

      {/* Legend */}
      <div className="absolute z-[500] left-3 top-14 bg-surface/90 backdrop-blur-md border border-line rounded-2xl px-3 py-2 text-[11px] shadow-card space-y-1">
        <div className="flex items-center gap-2 font-semibold">
          <span className="w-2.5 h-2.5 rounded-full bg-red-500" />
          <span>{hotLabel}</span>
        </div>

        <div className="flex items-center gap-2 font-semibold">
          <span className="w-2.5 h-2.5 rounded-full bg-amber-500" />
          <span>Steady</span>
        </div>

        <div className="flex items-center gap-2 font-semibold">
          <span className="w-2.5 h-2.5 rounded-full bg-blue-500" />
          <span>{coldLabel}</span>
        </div>

        <div className="border-t border-line/70 pt-1 mt-1 space-y-1">
          <div className="flex items-center gap-2">
            <span className="w-3 h-3 rounded-full border-2 border-green-600" />
            <span>Exact mandi location</span>
          </div>

          <div className="flex items-center gap-2">
            <span className="w-3 h-3 rounded-full border-2 border-dashed border-amber-600" />
            <span>Approximate town location</span>
          </div>
        </div>

        <div className="text-[9.5px] text-muted pt-0.5">
          Market zones · Database
        </div>

        {userLocation && (
          <div className="text-[9.5px] text-blue-600 pt-1">
            <span className="inline-block w-2 h-2 rounded-full bg-blue-500 mr-1" />
            Live location detected
          </div>
        )}
      </div>

      {/* Map Controls */}
      <div className="absolute z-[500] right-3 top-14 flex flex-col gap-1.5">
        <button
          className="ibtn"
          aria-label="Zoom in"
          onClick={() => map?.zoomIn()}
        >
          <Plus size={16} />
        </button>

        <button
          className="ibtn"
          aria-label="Zoom out"
          onClick={() => map?.zoomOut()}
        >
          <Minus size={16} />
        </button>

        <button
          className="ibtn text-blue-600"
          aria-label="Find my current location"
          onClick={locateUser}
        >
          <LocateFixed size={16} />
        </button>

        <button
          className={`ibtn ${
            hot
              ? 'border-red-400/60 bg-red-50/90 dark:bg-red-950/50 text-red-600'
              : 'opacity-45'
          }`}
          onClick={() => setHot(!hot)}
          aria-label="Toggle hot zones"
        >
          <Flame size={15} />
        </button>

        <button
          className={`ibtn ${
            cold
              ? 'border-blue-400/60 bg-blue-50/90 dark:bg-blue-950/50 text-blue-600'
              : 'opacity-45'
          }`}
          onClick={() => setCold(!cold)}
          aria-label="Toggle cold zones"
        >
          <Snowflake size={15} />
        </button>
      </div>

      {/* Location Error */}
      {locationError && (
        <div className="absolute z-[600] bottom-5 left-3 right-3 bg-surface border border-line rounded-xl p-3 shadow-card text-xs">
          <div className="font-semibold text-red-500">
            Location unavailable
          </div>
          <div className="text-muted mt-1">
            {locationError}
          </div>
          <button
            className="text-blue-600 font-semibold mt-2"
            onClick={locateUser}
          >
            Try again
          </button>
        </div>
      )}
    </div>
  )
}
