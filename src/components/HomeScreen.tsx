'use client'

import { useEffect, useRef, useState } from 'react'
import dynamic from 'next/dynamic'
import { ArrowRight, MapPin } from 'lucide-react'
import { CROPS, CropId, inr } from '@/lib/data'
import { Lang, tr } from '@/lib/i18n'
import { useMarketData } from '@/lib/useMarketData'

const MapView = dynamic(() => import('./MapView'), {
  ssr: false,
  loading: () => (
    <div className="absolute inset-0 bg-paper animate-pulse" />
  ),
})

const tone = {
  hot: 'bg-red-500/12 text-red-700 dark:text-red-300 border border-red-500/25',
  mid: 'bg-amber-500/12 text-amber-800 dark:text-amber-300 border border-amber-500/25',
  cold: 'bg-blue-500/12 text-blue-700 dark:text-blue-300 border border-blue-500/25',
}

export default function HomeScreen({
  lang,
  crop,
  setCrop,
  onDetails,
}: {
  lang: Lang
  crop: CropId
  setCrop: (c: CropId) => void
  onDetails: (openCalc?: boolean) => void
}) {
  const [sel, setSel] = useState('')
  const [hot, setHot] = useState(true)
  const [cold, setCold] = useState(true)

  // Bottom sheet slider state
  const [collapsed, setCollapsed] = useState(false)
  const [dragY, setDragY] = useState(0)
  const [isDragging, setIsDragging] = useState(false)
  const startYRef = useRef(0)

  const { mandis, zones, loading, error } = useMarketData()

  useEffect(() => {
    if (mandis.length > 0 && !mandis.some((m) => m.id === sel)) {
      setSel(mandis[0].id)
    }
  }, [mandis, sel])

  const m = mandis.find((x) => x.id === sel)
  const p = m?.prices[crop]

  const pctPos = p
    ? Math.min(
        100,
        Math.max(
          0,
          ((p.modal - p.min) / Math.max(1, p.max - p.min)) * 100
        )
      )
    : 0

  // Pointer handlers for sliding down & up
  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId)
    startYRef.current = e.clientY
    setIsDragging(true)
  }

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging) return
    const delta = e.clientY - startYRef.current
    // Restrict drag direction based on current state
    if (!collapsed) {
      setDragY(Math.max(0, delta)) // Only allow dragging down when open
    } else {
      setDragY(Math.min(0, delta)) // Only allow dragging up when collapsed
    }
  }

  const handlePointerUp = () => {
    if (!isDragging) return
    setIsDragging(false)

    // Tap (minimal movement) toggles open/closed
    if (Math.abs(dragY) < 6) {
      setCollapsed((prev) => !prev)
    } else if (!collapsed && dragY > 50) {
      // Swiped down far enough -> collapse
      setCollapsed(true)
    } else if (collapsed && dragY < -50) {
      // Swiped up far enough -> expand
      setCollapsed(false)
    }

    setDragY(0)
  }

  return (
    <div className="relative h-full overflow-hidden">
      <MapView
        selected={sel}
        onSelect={(x) => {
          setSel(x.id)
          setCollapsed(false) // Automatically slide up when a map pin is clicked
        }}
        crop={crop}
        mandis={mandis}
        zones={zones}
        hot={hot}
        cold={cold}
        setHot={setHot}
        setCold={setCold}
        hotLabel={tr(lang, 'hot')}
        coldLabel={tr(lang, 'cold')}
      />

      {/* Crop Selector */}
      <div className="absolute z-[500] top-3 left-3 right-3 flex gap-1.5 overflow-x-auto no-scrollbar pb-1">
        {(Object.keys(CROPS) as CropId[]).map((c) => (
          <button
            key={c}
            onClick={() => setCrop(c)}
            className={`chip backdrop-blur-md ${
              crop === c ? 'chip-on' : 'bg-surface/92'
            }`}
          >
            <span>{CROPS[c][lang]}</span>
          </button>
        ))}
      </div>

      {/* Database Status */}
      {loading && (
        <div className="absolute z-[500] top-16 left-3 bg-surface/95 rounded-xl px-3 py-2 text-xs shadow-card">
          Loading market data...
        </div>
      )}

      {error && (
        <div className="absolute z-[500] top-16 left-3 right-3 bg-red-50 text-red-700 rounded-xl px-3 py-2 text-xs">
          Unable to load market data: {error}
        </div>
      )}

      {/* Market Card (Draggable Bottom Sheet) */}
      <div
        style={{
          transform: collapsed
            ? `translateY(calc(100% - 76px + ${dragY}px))`
            : `translateY(${dragY}px)`,
        }}
        className={`absolute z-[500] bottom-0 inset-x-0 bg-surface/98 backdrop-blur-lg border-t border-line rounded-t-[26px] px-4 pt-2 pb-4 shadow-sheet ${
          isDragging ? 'transition-none' : 'transition-transform duration-300 ease-out'
        }`}
      >
        {/* Drag Handle Area */}
        <div
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          className="py-2 -mt-1 mb-1 cursor-grab active:cursor-grabbing touch-none select-none"
          title={collapsed ? 'Slide up for details' : 'Slide down to minimize'}
        >
          <div className="w-10 h-1.5 rounded-full bg-line mx-auto" />
        </div>

        {m ? (
          <>
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 text-[11px] font-semibold text-muted">
                  <MapPin size={12} className="text-forest shrink-0" />
                  <span>
                    {tr(lang, 'nearest')} ·{' '}
                    <b className="num text-ink">{m.km} km</b>
                    {' · '}{m.updated}
                  </span>
                </div>

                <h3 className="font-extrabold text-[17px] tracking-tight truncate mt-0.5">
                  {m.name}
                </h3>

                <p className="text-[11px] text-muted mt-0.5">
                  {m.location}
                </p>
              </div>

              <span
                className={`text-[11px] font-bold px-2.5 py-1 rounded-full shrink-0 ${tone[m.demand]}`}
              >
                {tr(lang, 'demand')}: {tr(lang, m.demand)}
              </span>
            </div>

            {/* Real database price */}
            <div className="mt-3 p-2.5 rounded-2xl bg-paper border border-line/80">
              {p ? (
                <>
                  <div className="flex items-baseline justify-between">
                    <div>
                      <span className="num text-[24px] font-extrabold text-forest">
                        {inr(p.modal)}
                      </span>
                      <span className="text-xs font-semibold text-muted">
                        {' '}/q · {CROPS[crop][lang]}
                      </span>
                    </div>
                    <span className="text-[10px] font-semibold text-muted">
                      Market price
                    </span>
                  </div>

                  <div className="mt-2">
                    <div className="h-1.5 w-full rounded-full bg-line relative overflow-hidden">
                      <div
                        className="absolute inset-y-0 left-0 rounded-full bg-gradient-to-r from-amber-500 via-emerald-500 to-forest"
                        style={{ width: `${pctPos}%` }}
                      />
                    </div>

                    <div className="flex justify-between text-[10.5px] font-semibold text-muted mt-1 num">
                      <span>
                        {tr(lang, 'min')} {inr(p.min)}
                      </span>
                      <span className="text-ink font-bold">
                        {tr(lang, 'modal')} {inr(p.modal)}
                      </span>
                      <span>
                        {tr(lang, 'max')} {inr(p.max)}
                      </span>
                    </div>
                  </div>
                </>
              ) : (
                <div className="text-sm text-muted py-2">
                  No price available for {CROPS[crop].en} at this mandi.
                </div>
              )}
            </div>

            <div className="flex items-center gap-2 mt-3">
              <div className="text-xs font-semibold text-muted bg-paper px-3 py-2.5 rounded-xl border border-line/80">
                {m.location || 'Location unavailable'}
              </div>

              <button
                className="btn flex-1"
                onClick={() => onDetails(false)}
              >
                <span>{tr(lang, 'details')}</span>
                <ArrowRight size={15} />
              </button>
            </div>
          </>
        ) : (
          <div className="py-5 text-center text-sm text-muted">
            {loading
              ? 'Fetching mandis from Supabase...'
              : 'No mandi locations found. Add mandi records in Supabase.'}
          </div>
        )}
      </div>
    </div>
  )
}