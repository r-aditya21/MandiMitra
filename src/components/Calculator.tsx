'use client'
import { useState } from 'react'
import { Trophy, Truck } from 'lucide-react'
import { CROPS, CropId, MANDIS, priceOf, inr } from '@/lib/data'
import { Lang, tr } from '@/lib/i18n'

const picks = ['pune', 'bar', 'pim'].map((id) => MANDIS.find((m) => m.id === id)!)
const PRESETS = [10, 20, 50, 100]

export default function Calculator({ lang, initCrop }: { lang: Lang; initCrop: CropId }) {
  const [crop, setCrop] = useState(initCrop)
  const [qty, setQty] = useState(20)
  const [unit, setUnit] = useState<'q' | 'kg'>('q')
  const [hand, setHand] = useState(600)
  const [tcost, setT] = useState<Record<string, number>>(() =>
    Object.fromEntries(picks.map((m) => [m.id, Math.round((m.km * 2.2) / 10) * 10 || 45]))
  )

  const Q = unit === 'kg' ? qty / 100 : qty
  const rows = picks
    .map((m) => {
      const g = priceOf(crop, m).modal * Q
      const e = (tcost[m.id] || 0) * Q + hand
      return { m, g, e, n: g - e }
    })
    .sort((a, b) => b.n - a.n)

  const best = Math.max(...rows.map((r) => r.n))
  const mx = Math.max(...rows.map((r) => Math.abs(r.n)), 1)

  return (
    <div>
      <div className="card">
        <label className="lbl mt-0">Crop</label>
        <select
          className="inp font-semibold"
          value={crop}
          onChange={(e) => setCrop(e.target.value as CropId)}
        >
          {(Object.keys(CROPS) as CropId[]).map((c) => (
            <option key={c} value={c}>
              {CROPS[c][lang]} ({inr(CROPS[c].base)}/q base)
            </option>
          ))}
        </select>

        <div className="flex gap-2">
          <div className="flex-1">
            <label className="lbl">{tr(lang, 'qty')}</label>
            <input
              className="inp num font-bold"
              type="number"
              min={0}
              value={qty}
              onChange={(e) => setQty(Math.max(0, +e.target.value))}
            />
          </div>
          <div className="w-28">
            <label className="lbl">Unit</label>
            <select
              className="inp font-semibold"
              value={unit}
              onChange={(e) => setUnit(e.target.value as 'q' | 'kg')}
            >
              <option value="q">Quintal</option>
              <option value="kg">Kg</option>
            </select>
          </div>
        </div>

        {/* Quick Quantity Chips */}
        {unit === 'q' && (
          <div className="flex gap-1.5 mt-2">
            {PRESETS.map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => setQty(v)}
                className={`num px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-all ${
                  qty === v
                    ? 'bg-forest/12 border-forest text-forest'
                    : 'bg-paper border-line text-muted'
                }`}
              >
                {v} q
              </button>
            ))}
          </div>
        )}

        <label className="lbl">{tr(lang, 'handling')}</label>
        <input
          className="inp num font-semibold"
          type="number"
          min={0}
          value={hand}
          onChange={(e) => setHand(Math.max(0, +e.target.value))}
        />
      </div>

      {/* Ranked Net Realization Cards */}
      {rows.map((r) => {
        const isBest = r.n === best && r.n > 0
        return (
          <div
            key={r.m.id}
            className={`card ${isBest ? 'border-2 border-fresh ring-4 ring-fresh/10' : ''}`}
          >
            <div className="flex items-center justify-between">
              <div>
                <b className="text-[15px] font-extrabold">{r.m.name}</b>
                <div className="text-[11px] text-muted num">{r.m.km} km away</div>
              </div>
              {isBest && (
                <span className="inline-flex items-center gap-1 text-[11px] font-extrabold bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 px-2.5 py-1 rounded-full">
                  <Trophy size={12} />
                  {tr(lang, 'best')}
                </span>
              )}
            </div>

            <div className="flex items-center gap-2 mt-2.5">
              <Truck size={15} className="text-muted shrink-0" />
              <span className="text-xs font-semibold text-muted flex-1">
                {tr(lang, 'transport')}
              </span>
              <input
                className="inp !w-24 !py-1.5 text-right num font-bold"
                type="number"
                min={0}
                value={tcost[r.m.id]}
                onChange={(e) => setT({ ...tcost, [r.m.id]: Math.max(0, +e.target.value) })}
              />
            </div>

            <div className="mt-3 pt-2.5 border-t border-line/80">
              <div className="flex justify-between text-xs text-muted num">
                <span>
                  {tr(lang, 'revenue')}: <b className="text-ink">{inr(r.g)}</b>
                </span>
                <span>
                  {tr(lang, 'expenses')}: <b className="text-rose-600">−{inr(r.e)}</b>
                </span>
              </div>

              <div className="flex items-baseline justify-between mt-1">
                <span className="text-xs font-bold uppercase tracking-wider text-muted">
                  {tr(lang, 'net')}
                </span>
                <span className="num text-[23px] font-extrabold text-forest">{inr(r.n)}</span>
              </div>

              <div className="h-2 rounded-full bg-line overflow-hidden mt-1.5">
                <div
                  className="h-full rounded-full bg-fresh transition-all duration-300"
                  style={{
                    width: `${Math.max(5, (Math.abs(r.n) / mx) * 100)}%`,
                    opacity: isBest ? 1 : 0.45,
                  }}
                />
              </div>
            </div>
          </div>
        )
      })}
    </div>
  )
}
