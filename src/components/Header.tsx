'use client'
import { useState } from 'react'
import { Bell, Moon, ScanSearch, Sun, X } from 'lucide-react'
import { ALERTS } from '@/lib/data'
import { Lang, tr } from '@/lib/i18n'

export default function Header({
  lang,
  setLang,
  sub,
  dark,
  setDark,
}: {
  lang: Lang
  setLang: (l: Lang) => void
  sub: string
  dark: boolean
  setDark: (d: boolean) => void
}) {
  const [openAlerts, setOpenAlerts] = useState(false)

  return (
    <>
      <header className="relative z-[600] flex items-center gap-2.5 px-3.5 py-2.5 bg-surface/95 backdrop-blur-md border-b border-line">
        <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#0f3d24] to-[#1e6b40] text-white grid place-items-center shadow-sm">
          <ScanSearch size={19} strokeWidth={2.2} />
        </div>
        <div className="flex-1 min-w-0 leading-tight">
          <div className="flex items-center gap-1.5">
            <b className="text-[15.5px] font-extrabold tracking-tight text-forest">MandiMitra</b>
            <span className="text-[9.5px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded bg-forest/10 text-forest">
              APMC
            </span>
          </div>
          <small className="block truncate text-[11px] font-medium text-muted">{sub}</small>
        </div>

        <button
          className="ibtn"
          aria-label="Toggle theme"
          onClick={() => setDark(!dark)}
          title={dark ? 'Light Mode' : 'Dark Mode'}
        >
          {dark ? <Sun size={15} className="text-amber-400" /> : <Moon size={15} />}
        </button>

        <button
          className="ibtn relative"
          aria-label="Notifications"
          onClick={() => setOpenAlerts(!openAlerts)}
        >
          <Bell size={15} />
          <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-red-500 ring-2 ring-surface" />
        </button>

        <button
          className="ibtn font-extrabold text-forest"
          onClick={() => setLang(lang === 'en' ? 'hi' : 'en')}
        >
          {lang === 'en' ? 'हिं' : 'EN'}
        </button>
      </header>

      {openAlerts && (
        <div className="absolute inset-x-3 top-14 z-[800] bg-surface border border-line rounded-2xl p-3 shadow-float animate-in fade-in duration-150">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-extrabold uppercase tracking-wider text-forest">
              {tr(lang, 'notifications')}
            </span>
            <button
              onClick={() => setOpenAlerts(false)}
              className="p-1 rounded-lg text-muted hover:bg-paper"
            >
              <X size={15} />
            </button>
          </div>
          <div className="space-y-2">
            {ALERTS.map((a) => (
              <div
                key={a.id}
                className="flex items-start gap-2.5 p-2 rounded-xl bg-paper/80 border border-line/60"
              >
                <span
                  className={`mt-1 w-2 h-2 rounded-full shrink-0 ${
                    a.tone === 'hot' ? 'bg-red-500' : 'bg-amber-500'
                  }`}
                />
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-semibold leading-snug">
                    {lang === 'en' ? a.titleEn : a.titleHi}
                  </p>
                  <span className="text-[10.5px] text-muted">{a.time}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </>
  )
}
