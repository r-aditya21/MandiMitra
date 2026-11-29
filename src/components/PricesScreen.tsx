
'use client'

import { useMemo, useState } from 'react'
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
} from 'recharts'
import { Search, ArrowUpDown, Calculator as CalcIcon } from 'lucide-react'
import { CROPS, CropId, inr } from '@/lib/data'
import { useMarketData } from '@/lib/useMarketData'
import { Lang, tr } from '@/lib/i18n'
import Calculator from './Calculator'

export default function PricesScreen({
  lang,
  crop,
  setCrop,
  initialSubTab = 'cmp',
}: {
  lang: Lang
  crop: CropId
  setCrop: (c: CropId) => void
  initialSubTab?: 'cmp' | 'calc'
}) {
  const [tab, setTab] = useState<'cmp' | 'calc'>(initialSubTab)
  const [q, setQ] = useState('')
  const [hi, setHi] = useState(true)

  const { mandis, loading, error } = useMarketData()

  const keys = (Object.keys(CROPS) as CropId[]).filter((c) =>
    (CROPS[c].en + CROPS[c].hi)
      .toLowerCase()
      .includes(q.toLowerCase())
  )

  // Only show mandis that have an actual price for the selected crop.
  const rows = useMemo(() => {
    return mandis
      .filter((m) => m.prices[crop] != null)
      .sort((a, b) => {
        const priceA = a.prices[crop]?.modal ?? 0
        const priceB = b.prices[crop]?.modal ?? 0

        return hi ? priceB - priceA : a.km - b.km
      })
  }, [mandis, crop, hi])

  const topMandi = rows[0]

  // Compare actual current prices across mandis.
  const chartData = rows.map((m) => ({
    day: m.name,
    price: m.prices[crop]?.modal ?? 0,
  }))

  return (
    <div className="p-3.5 pb-6">
      <div className="flex bg-line/70 rounded-2xl p-1 mb-3.5">
        {(['cmp', 'calc'] as const).map((k) => (
          <button
            key={k}
            onClick={() => setTab(k)}
            className={`flex-1 py-2 rounded-xl text-[13px] font-bold transition-all ${
              tab === k
                ? 'bg-surface text-forest shadow-sm'
                : 'text-muted hover:text-ink'
            }`}
          >
            {tr(lang, k)}
          </button>
        ))}
      </div>

      {tab === 'calc' ? (
        <Calculator lang={lang} initCrop={crop} />
      ) : (
        <>
          <div className="relative">
            <Search
              size={16}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-muted"
            />
            <input
              className="inp pl-9"
              placeholder={tr(lang, 'search')}
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </div>

          <div className="flex gap-1.5 overflow-x-auto no-scrollbar py-2.5">
            {keys.map((c) => (
              <button
                key={c}
                onClick={() => setCrop(c)}
                className={`chip ${crop === c ? 'chip-on' : ''}`}
              >
                {CROPS[c][lang]}
              </button>
            ))}
          </div>

          {!keys.length && (
            <p className="text-center text-muted text-sm py-7">
              {tr(lang, 'nomatch')}
            </p>
          )}

          {loading && (
            <div className="card text-center text-sm text-muted">
             Loading latest market prices...
            </div>
          )}

          {error && (
            <div className="card text-center text-sm text-red-500">
              Unable to load market prices: {error}
            </div>
          )}

          {!loading && !error && topMandi && (
            <div className="card">
              <div className="flex items-center justify-between mb-1.5">
                <div>
                  <div className="text-[11px] font-bold uppercase tracking-wider text-muted">
                    Current Mandi Price Comparison
                  </div>
                  <div className="text-sm font-extrabold text-ink">
                    {CROPS[crop][lang]}
                  </div>
                </div>
                <span className="num text-xs font-bold px-2.5 py-1 rounded-full bg-forest/10 text-forest">
                  {rows.length} mandis
                </span>
              </div>

              <div className="h-32 w-full">
                <ResponsiveContainer>
                  <AreaChart
                    data={chartData}
                    margin={{ top: 6, right: 6, left: 6, bottom: 0 }}
                  >
                    <defs>
                      <linearGradient
                        id="priceGrad"
                        x1="0"
                        y1="0"
                        x2="0"
                        y2="1"
                      >
                        <stop
                          offset="5%"
                          stopColor="#16a34a"
                          stopOpacity={0.32}
                        />
                        <stop
                          offset="95%"
                          stopColor="#16a34a"
                          stopOpacity={0}
                        />
                      </linearGradient>
                    </defs>

                    <XAxis
                      dataKey="day"
                      tick={{ fontSize: 10, fill: '#6b7280' }}
                      axisLine={false}
                      tickLine={false}
                    />

                    <YAxis hide />

                    <Tooltip
                      contentStyle={{
                        borderRadius: '12px',
                        border: '1px solid #e4dfd3',
                        fontSize: '12px',
                        fontWeight: 700,
                      }}
                      formatter={(value) => [`₹${Number(value ?? 0)}`, 'Price']}
                    />

                    <Area
                      type="monotone"
                      dataKey="price"
                      stroke="#16a34a"
                      strokeWidth={2.5}
                      fill="url(#priceGrad)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
              <p className="text-[10px] text-muted">
                Current recorded prices across available mandis, not historical
                trends.
              </p>
            </div>
          )}

          <div className="flex items-center justify-between my-2.5">
            <div>
              <b className="text-base font-extrabold">
                {CROPS[crop][lang]}
              </b>
              <span className="text-xs text-muted ml-2">
  Latest market rates
</span>
            </div>

            <button
              onClick={() => setHi(!hi)}
              className="chip text-forest border-forest/30"
            >
              <ArrowUpDown size={13} />
              <span>{hi ? tr(lang, 'sort') : tr(lang, 'sortDist')}</span>
            </button>
          </div>

          {!loading && !error && rows.length === 0 && (
            <div className="card text-center py-6">
              <p className="font-bold text-ink">
                No prices available
              </p>
              <p className="text-xs text-muted mt-1">
                No recorded price is available for this crop yet.
              </p>
            </div>
          )}

          {rows.map((m, idx) => {
            const p = m.prices[crop]!

            const pctPos = Math.min(
              100,
              Math.max(
                0,
                ((p.modal - p.min) / Math.max(1, p.max - p.min)) * 100
              )
            )

            return (
              <div
                key={m.id}
                className={`card ${
                  idx === 0 && hi ? 'border-2 border-fresh/70' : ''
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-1.5">
                      <b className="text-[15px] font-bold">{m.name}</b>

                      {idx === 0 && hi && (
                        <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
                          Top Rate
                        </span>
                      )}
                    </div>

                    <div className="text-xs text-muted mt-0.5">
                      {m.location || 'Location unavailable'}
                      {typeof m.km === 'number' ? ` · ${m.km} km` : ''}
                    </div>
                  </div>

                  <div className="text-right">
                    <div className="num text-[22px] font-extrabold text-forest leading-none">
                      {inr(p.modal)}
                    </div>
                    <div className="text-[10.5px] font-semibold text-muted mt-1">
                      {tr(lang, 'modal')} /q
                    </div>
                  </div>
                </div>

                <div className="mt-2.5 pt-2 border-t border-line/70">
                  <div className="h-1.5 w-full rounded-full bg-line overflow-hidden">
                    <div
                      className="h-full rounded-full bg-fresh"
                      style={{ width: `${pctPos}%` }}
                    />
                  </div>

                  <div className="flex items-center justify-between mt-1.5">
                    <span className="text-[11px] font-semibold text-muted num">
                      {tr(lang, 'min')} {inr(p.min)} — {tr(lang, 'max')}{' '}
                      {inr(p.max)}
                    </span>

                    <button
                      onClick={() => setTab('calc')}
                      className="inline-flex items-center gap-1 text-[11px] font-bold text-forest hover:underline"
                    >
                      <CalcIcon size={12} />
                      <span>{tr(lang, 'calcNet')}</span>
                    </button>
                  </div>
                </div>
              </div>
            )
          })}
        </>
      )}

      <p className="text-[10.5px] text-muted text-center py-2">
        Prices are based on the latest records in the database.
      </p>
    </div>
  )
}
