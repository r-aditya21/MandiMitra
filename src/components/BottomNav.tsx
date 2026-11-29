'use client'
import { Home, IndianRupee, Users, Store, User } from 'lucide-react'
import { Lang, tr, Key } from '@/lib/i18n'

export type Tab = 'home' | 'prices' | 'groups' | 'market' | 'profile'

const items: [Tab, typeof Home][] = [
  ['home', Home],
  ['prices', IndianRupee],
  ['groups', Users],
  ['market', Store],
  ['profile', User],
]

export default function BottomNav({
  tab,
  setTab,
  lang,
}: {
  tab: Tab
  setTab: (t: Tab) => void
  lang: Lang
}) {
  return (
    <nav className="flex bg-surface/95 backdrop-blur-md border-t border-line px-1.5 pt-1.5 pb-[max(6px,env(safe-area-inset-bottom))]">
      {items.map(([k, Icon]) => {
        const active = tab === k
        return (
          <button
            key={k}
            onClick={() => setTab(k)}
            className={`flex-1 flex flex-col items-center gap-0.5 py-1 rounded-xl text-[10.5px] font-bold transition-all ${
              active ? 'text-forest' : 'text-muted hover:text-ink'
            }`}
          >
            <div
              className={`px-3.5 py-1 rounded-full transition-all ${
                active ? 'bg-forest/12' : 'bg-transparent'
              }`}
            >
              <Icon size={19} strokeWidth={active ? 2.5 : 1.9} />
            </div>
            <span>{tr(lang, k as Key)}</span>
          </button>
        )
      })}
    </nav>
  )
}
