
'use client'

import { useEffect, useState } from 'react'
import { Plus, Check, X, MapPin, Award } from 'lucide-react'
import { CROPS, CropId, inr } from '@/lib/data'
import { Lang, tr } from '@/lib/i18n'
import { supabase } from '@/lib/supabase'

type Offer = {
  id: string
  lot_id: string
  buyer_id: string
  offer_price: number
  status: string
}

type Lot = {
  id: string
  crop: CropId
  qty: number
  quality: string
  loc: string
  ask: number
  own: boolean
  seller: string
  offers: Offer[]
}

export default function MarketScreen({
  lang,
  notify,
}: {
  lang: Lang
  notify: (msg: string) => void
}) {
  const [lots, setLots] = useState<Lot[]>([])
  const [role, setRole] = useState<'farmer' | 'buyer'>('farmer')
  const [amt, setAmt] = useState<Record<string, string>>({})
  const [showNew, setShowNew] = useState(false)
  const [newCrop, setNewCrop] = useState<CropId>('onion')
  const [newQty, setNewQty] = useState('25')
  const [newAsk, setNewAsk] = useState('1950')
  const [userId, setUserId] = useState<string | null>(null)
  const [cropIds, setCropIds] = useState<Record<string, string>>({})
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  async function loadMarket() {
    setLoading(true)
    setError('')

    try {
      const { data: auth, error: authError } = await supabase.auth.getUser()
      if (authError) throw authError

      const currentUser = auth.user?.id ?? null
      setUserId(currentUser)

      const [cropResult, lotResult, offerResult] = await Promise.all([
        supabase.from('crops').select('id, name'),
        supabase.from('crop_lots').select('*').order('created_at', { ascending: false }),
        supabase.from('offers').select('*'),
      ])

      if (cropResult.error) throw cropResult.error
      if (lotResult.error) throw lotResult.error
      if (offerResult.error) throw offerResult.error

      const ids: Record<string, string> = {}
      const cropNames: Record<string, CropId> = {}

      cropResult.data.forEach((c) => {
        ids[c.name.toLowerCase()] = c.id
      })

      ;(Object.keys(CROPS) as CropId[]).forEach((key) => {
        cropNames[key] = key
      })

      setCropIds(ids)

      const mapped: Lot[] = (lotResult.data || [])
        .map((lot) => {
          const cropName = cropResult.data.find(
            (c) => c.id === lot.crop_id
          )?.name?.toLowerCase()

          const cropKey = (Object.keys(CROPS) as CropId[]).find(
            (key) => CROPS[key].en.toLowerCase() === cropName
          )

          if (!cropKey) return null

          return {
            id: lot.id,
            crop: cropKey,
            qty: Number(lot.quantity || 0),
            quality: 'Available',
            loc: 'Location not provided',
            ask: Number(lot.expected_price || 0),
            own: lot.farmer_id === currentUser,
            seller: lot.farmer_id === currentUser ? 'You' : 'Farmer',
            offers: (offerResult.data || [])
              .filter((offer) => offer.lot_id === lot.id)
              .map((offer) => ({
                id: offer.id,
                lot_id: offer.lot_id,
                buyer_id: offer.buyer_id,
                offer_price: Number(offer.offer_price),
                status: offer.status === 'pending' ? 'new' : offer.status,
              })),
          }
        })
        .filter((lot): lot is Lot => lot !== null)

      setLots(mapped)
    } catch (err: any) {
      setError(err.message || 'Unable to load marketplace')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadMarket()
  }, [])

  const visibleLots =
    role === 'farmer' ? lots.filter((lot) => lot.own) : lots

  async function createListing() {
    if (!userId) {
      notify('Please sign in before listing crops.')
      return
    }

    const quantity = Number(newQty)
    const price = Number(newAsk)
    const cropId = cropIds[CROPS[newCrop].en.toLowerCase()]

    if (!cropId || quantity <= 0 || price <= 0) {
      notify('Enter valid crop, quantity and price details.')
      return
    }

    setSaving(true)

    try {
      const { error } = await supabase.from('crop_lots').insert({
        farmer_id: userId,
        crop_id: cropId,
        quantity,
        unit: 'quintal',
        expected_price: price,
        status: 'available',
      })

      if (error) throw error

      setShowNew(false)
      setNewQty('25')
      setNewAsk('1950')
      await loadMarket()
      notify(`Listed ${quantity}q ${CROPS[newCrop].en} at ${inr(price)}/q`)
    } catch (err: any) {
      notify(err.message || 'Could not create listing.')
    } finally {
      setSaving(false)
    }
  }

  async function sendOffer(lot: Lot) {
    if (!userId) {
      notify('Please sign in before making an offer.')
      return
    }

    if (lot.own) {
      notify('You cannot make an offer on your own listing.')
      return
    }

    const price = Number(amt[lot.id] || 0)

    if (price <= 0) {
      notify('Enter a valid offer price.')
      return
    }

    setSaving(true)

    try {
      const { error } = await supabase.from('offers').insert({
        lot_id: lot.id,
        buyer_id: userId,
        offer_price: price,
        status: 'pending',
      })

      if (error) throw error

      setAmt((old) => ({ ...old, [lot.id]: '' }))
      await loadMarket()
      notify(`Offer sent: ${inr(price)}/q`)
    } catch (err: any) {
      notify(err.message || 'Could not send offer.')
    } finally {
      setSaving(false)
    }
  }

  async function updateOffer(offer: Offer, status: 'accepted' | 'rejected') {
    setSaving(true)

    try {
      const { error } = await supabase
        .from('offers')
        .update({ status })
        .eq('id', offer.id)

      if (error) throw error

      await loadMarket()
      notify(status === 'accepted' ? 'Offer accepted!' : 'Offer declined.')
    } catch (err: any) {
      notify(err.message || 'Could not update offer.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="p-3.5 pb-6">
      <div className="flex items-center justify-between mb-3">
        <h2 className="text-xl font-extrabold tracking-tight">
          {tr(lang, 'market')}
        </h2>

        {role === 'farmer' && (
          <button
            className="btn !py-2 !px-3"
            onClick={() => setShowNew(!showNew)}
          >
            <Plus size={15} />
            <span>{tr(lang, 'listLot')}</span>
          </button>
        )}
      </div>

      <div className="flex bg-line/70 rounded-2xl p-1 mb-3.5">
        {(['farmer', 'buyer'] as const).map((r) => (
          <button
            key={r}
            onClick={() => setRole(r)}
            className={`flex-1 py-2 rounded-xl text-[13px] font-bold transition-all ${
              role === r
                ? 'bg-surface text-forest shadow-sm'
                : 'text-muted hover:text-ink'
            }`}
          >
            {tr(lang, r)}
          </button>
        ))}
      </div>

      {showNew && role === 'farmer' && (
        <div className="card border-2 border-forest/35">
          <div className="flex items-center justify-between mb-1">
            <b className="text-sm font-extrabold text-forest">
              New Harvest Lot
            </b>
            <button onClick={() => setShowNew(false)} className="text-muted">
              <X size={16} />
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="lbl">Crop</label>
              <select
                className="inp font-semibold"
                value={newCrop}
                onChange={(e) => setNewCrop(e.target.value as CropId)}
              >
                {(Object.keys(CROPS) as CropId[]).map((c) => (
                  <option key={c} value={c}>
                    {CROPS[c][lang]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="lbl">Quantity (q)</label>
              <input
                className="inp num font-bold"
                type="number"
                min="1"
                value={newQty}
                onChange={(e) => setNewQty(e.target.value)}
              />
            </div>

            <div className="col-span-2">
              <label className="lbl">Expected Price (₹/q)</label>
              <input
                className="inp num font-bold"
                type="number"
                min="1"
                value={newAsk}
                onChange={(e) => setNewAsk(e.target.value)}
              />
            </div>
          </div>

          <button
            className="btn w-full mt-3"
            disabled={saving}
            onClick={createListing}
          >
            {saving ? 'Publishing...' : 'Publish Lot'}
          </button>
        </div>
      )}

      {!userId && !loading && (
        <p className="text-xs text-muted py-2">
          Sign in to list crops, make offers and manage your listings.
        </p>
      )}

      {loading && (
        <p className="text-center text-muted text-sm py-7">
          Loading marketplace...
        </p>
      )}

      {error && (
        <p className="text-center text-red-500 text-sm py-5">{error}</p>
      )}

      {!loading && !error && visibleLots.map((lot) => (
        <div key={lot.id} className="card">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="flex items-center gap-1.5">
                <b className="text-[16px] font-extrabold">
                  {CROPS[lot.crop][lang]} ·{' '}
                  <span className="num">{lot.qty} q</span>
                </b>

                <span className="inline-flex items-center gap-0.5 text-[10.5px] font-bold px-2 py-0.5 rounded-full bg-amber-500/12 text-amber-800 dark:text-amber-300">
                  <Award size={11} />
                  {lot.quality}
                </span>
              </div>

              <div className="flex items-center gap-1.5 text-xs text-muted mt-1">
                <MapPin size={11} />
                <span>{lot.loc} · {lot.seller}</span>
              </div>
            </div>

            <div className="text-right">
              <div className="num text-[21px] font-extrabold text-forest leading-none">
                {inr(lot.ask)}
              </div>
              <div className="text-[10.5px] font-semibold text-muted mt-1">
                ask /q
              </div>
            </div>
          </div>

          {role === 'buyer' && !lot.own && (
            <div className="flex gap-2 mt-3 pt-2.5 border-t border-line/70">
              <input
                className="inp num font-bold"
                type="number"
                min="1"
                placeholder={`Offer ₹/q (ask ${lot.ask})`}
                value={amt[lot.id] || ''}
                onChange={(e) =>
                  setAmt({ ...amt, [lot.id]: e.target.value })
                }
              />

              <button
                className="btn shrink-0"
                disabled={saving}
                onClick={() => sendOffer(lot)}
              >
                {tr(lang, 'offer')}
              </button>
            </div>
          )}

          {role === 'farmer' && lot.own && (
            <div className="mt-3 pt-2.5 border-t border-line/70 space-y-2">
              <div className="text-[10.5px] font-bold uppercase tracking-wider text-muted">
                Trader Bids ({lot.offers.length})
              </div>

              {lot.offers.length ? (
                lot.offers.map((offer) => (
                  <div
                    key={offer.id}
                    className="flex items-center gap-2 p-2 rounded-xl bg-paper border border-line/70"
                  >
                    <div className="flex-1 min-w-0">
                      <b className="text-xs font-bold block truncate">
                        Trader
                      </b>
                      <div className="num text-sm font-extrabold text-forest">
                        {inr(offer.offer_price)}
                        <span className="text-[11px] font-normal text-muted">
                          {' '}/q
                        </span>
                      </div>
                    </div>

                    {offer.status === 'new' ? (
                      <div className="flex gap-1.5">
                        <button
                          className="btn !px-2.5 !py-1.5 text-xs"
                          disabled={saving}
                          onClick={() => updateOffer(offer, 'accepted')}
                        >
                          <Check size={14} />
                          <span>{tr(lang, 'accept')}</span>
                        </button>

                        <button
                          className="btn !bg-rose-600 !text-white !px-2.5 !py-1.5 text-xs"
                          disabled={saving}
                          onClick={() => updateOffer(offer, 'rejected')}
                        >
                          <X size={14} />
                        </button>
                      </div>
                    ) : (
                      <span
                        className={`text-[11px] font-bold px-2.5 py-1 rounded-full capitalize ${
                          offer.status === 'accepted'
                            ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                            : 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                        }`}
                      >
                        {offer.status}
                      </span>
                    )}
                  </div>
                ))
              ) : (
                <p className="text-xs text-muted">
                  Awaiting trader offers...
                </p>
              )}
            </div>
          )}
        </div>
      ))}

      {!loading && !error && !visibleLots.length && (
        <p className="text-center text-muted text-sm py-7">
          No crop listings available yet.
        </p>
      )}

      <p className="text-[10.5px] text-muted text-center py-2">
        Marketplace data from Supabase
      </p>
    </div>
  )
}
