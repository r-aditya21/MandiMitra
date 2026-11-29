
'use client'

import { useEffect, useState } from 'react'
import { MapPin, Sprout, Check, Edit3 } from 'lucide-react'
import { CROPS, CropId, PROFILE, Profile } from '@/lib/data'
import { Lang, tr } from '@/lib/i18n'
import { useLocal } from '@/lib/useLocal'
import { supabase } from '@/lib/supabase'

export default function ProfileScreen({
  lang,
  setLang,
  notify,
}: {
  lang: Lang
  setLang: (l: Lang) => void
  notify: (msg: string) => void
}) {
  const [p, setP] = useLocal<Profile>('ml_profile_v2', PROFILE)
  const [edit, setEdit] = useState(false)
  const [phone, setPhone] = useState('')
  const [userId, setUserId] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  // Load the signed-in user's Supabase profile
  useEffect(() => {
    let active = true

    async function loadProfile() {
      const { data: authData } = await supabase.auth.getUser()
      const user = authData.user

      if (!active || !user) return

      setUserId(user.id)

      const { data, error } = await supabase
        .from('profiles')
        .select('full_name, phone')
        .eq('id', user.id)
        .maybeSingle()

      if (!active) return

      if (error) {
        notify('Could not load your profile')
        return
      }

      if (data) {
        setP((current) => ({
          ...current,
          name: data.full_name || current.name,
        }))
        setPhone(data.phone || '')
      }
    }

    loadProfile()

    return () => {
      active = false
    }
  }, [setP, notify])

  const tog = (c: CropId) => {
    if (!edit) return

    setP({
      ...p,
      crops: p.crops.includes(c)
        ? p.crops.filter((x) => x !== c)
        : [...p.crops, c],
    })
  }

  const handleSave = async () => {
    if (saving) return

    setSaving(true)

    try {
      if (userId) {
        const { error } = await supabase
          .from('profiles')
          .upsert(
            {
              id: userId,
              full_name: p.name,
              phone: phone,
            },
            { onConflict: 'id' }
          )

        if (error) {
          notify(error.message)
          return
        }

        notify('Profile saved to Supabase')
      } else {
        notify('Saved on this device. Sign in to sync your profile.')
      }

      setEdit(false)
    } catch {
      notify('Something went wrong while saving')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="p-3.5 pb-6">
      <h2 className="text-xl font-extrabold tracking-tight mb-3">
        {tr(lang, 'profile')}
      </h2>

      {/* Farmer Identity Card */}
      <div className="card">
        <div className="flex items-center gap-3.5">
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-[#0f3d24] to-[#1e6b40] text-white grid place-items-center text-2xl font-extrabold shadow-sm shrink-0">
            {p.name[0] || 'F'}
          </div>

          <div className="flex-1 min-w-0">
            {edit ? (
              <div className="space-y-1.5">
                <input
                  className="inp font-bold"
                  value={p.name}
                  onChange={(e) => setP({ ...p, name: e.target.value })}
                  placeholder="Full name"
                />

                <input
                  className="inp text-xs"
                  value={p.village}
                  onChange={(e) => setP({ ...p, village: e.target.value })}
                  placeholder="Village"
                />

                <input
                  className="inp text-xs"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="Phone number"
                  type="tel"
                />
              </div>
            ) : (
              <>
                <b className="text-[18px] font-extrabold block truncate">
                  {p.name}
                </b>

                <div className="flex items-center gap-1 text-xs text-muted mt-0.5">
                  <MapPin size={12} className="text-forest" />
                  <span>{p.village}, Maharashtra</span>
                </div>

                <div className="inline-flex items-center gap-1 mt-1.5 text-[11px] font-bold px-2 py-0.5 rounded-full bg-forest/10 text-forest num">
                  <Sprout size={11} />
                  <span>{p.farmAcres} Acres Registered</span>
                </div>

                {phone && (
                  <div className="text-xs text-muted mt-1">{phone}</div>
                )}
              </>
            )}
          </div>
        </div>

        {!userId && (
          <p className="text-[11px] text-muted mt-3">
            Not signed in. Your profile changes are currently saved only on this device.
          </p>
        )}
      </div>

      {/* Preferred Crops */}
      <div className="card">
        <div className="flex items-center justify-between mb-2.5">
          <span className="text-xs font-extrabold uppercase tracking-wider text-muted">
            {tr(lang, 'crops')}
          </span>

          {edit && (
            <span className="text-[10.5px] font-semibold text-forest">
              Tap to toggle
            </span>
          )}
        </div>

        <div className="flex flex-wrap gap-1.5">
          {(Object.keys(CROPS) as CropId[]).map((c) => {
            const active = p.crops.includes(c)

            return (
              <button
                key={c}
                onClick={() => tog(c)}
                className={`chip ${active ? 'chip-on' : ''} ${!edit && !active ? 'opacity-55' : ''}`}
              >
                {active && <Check size={12} />}
                <span>{CROPS[c][lang]}</span>
              </button>
            )
          })}
        </div>
      </div>

      {/* Language Selector */}
      <div className="card">
        <div className="text-xs font-extrabold uppercase tracking-wider text-muted mb-2.5">
          {tr(lang, 'language')}
        </div>

        <div className="flex bg-line/70 rounded-xl p-1">
          {(
            [
              ['en', 'English'],
              ['hi', 'हिन्दी'],
            ] as const
          ).map(([k, n]) => (
            <button
              key={k}
              onClick={() => setLang(k)}
              className={`flex-1 py-2 rounded-lg text-[13px] font-bold transition-all ${
                lang === k
                  ? 'bg-surface text-forest shadow-sm'
                  : 'text-muted'
              }`}
            >
              {n}
            </button>
          ))}
        </div>
      </div>

      <button
        className="btn w-full mt-1"
        disabled={saving}
        onClick={() => {
          if (edit) {
            handleSave()
          } else {
            setEdit(true)
          }
        }}
      >
        {edit ? <Check size={16} /> : <Edit3 size={15} />}
        <span>
          {saving ? 'Saving...' : edit ? tr(lang, 'save') : tr(lang, 'edit')}
        </span>
      </button>

      <p className="text-center text-[11px] text-muted mt-3">
        <b className="font-extrabold text-forest">MandiMitra</b> · Your trusted
        companion for smarter farming.
      </p>
    </div>
  )
}
