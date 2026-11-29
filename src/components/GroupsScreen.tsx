
'use client'

import { useEffect, useState } from 'react'
import {
  Users,
  MapPin,
  PlusCircle,
  CheckCircle2,
} from 'lucide-react'
import { CROPS, CropId } from '@/lib/data'
import { Lang, tr } from '@/lib/i18n'
import { supabase } from '@/lib/supabase'

type FarmerGroup = {
  id: string
  name: string
  crop: CropId
  members: number
  qty: number
  target: number
  joined: boolean
  hub: string
}

export default function GroupsScreen({
  lang,
  crop,
  notify,
}: {
  lang: Lang
  crop: CropId
  notify: (msg: string) => void
}) {
  const [groups, setGroups] = useState<FarmerGroup[]>([])
  const [name, setName] = useState('')
  const [add, setAdd] = useState<Record<string, string>>({})
  const [userId, setUserId] = useState<string | null>(null)
  const [cropIds, setCropIds] = useState<Record<string, string>>({})
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  async function loadGroups(silent = false) {
    if (!silent) setLoading(true)
    setError('')

    try {
      const { data: auth } = await supabase.auth.getUser()
      const currentUser = auth.user?.id ?? null
      setUserId(currentUser)

      const [groupResult, cropResult] = await Promise.all([
        supabase.from('farmer_groups').select('*').order('created_at', { ascending: false }),
        supabase.from('crops').select('id, name'),
      ])

      if (groupResult.error) throw groupResult.error
      if (cropResult.error) throw cropResult.error

      const ids: Record<string, string> = {}

      cropResult.data.forEach((c) => {
        ids[c.name.toLowerCase()] = c.id
      })

      setCropIds(ids)

      let memberships: any[] = []

      if (currentUser) {
        const { data, error } = await supabase
          .from('group_members')
          .select('group_id, farmer_id, quantity')

        if (error) throw error
        memberships = data || []
      }

      const mapped = (groupResult.data || []).map((g) => {
        const members = memberships.filter((m) => m.group_id === g.id)

        const cropName =
          cropResult.data.find((c) => c.id === g.crop_id)?.name?.toLowerCase()

        const cropKey = (Object.keys(CROPS) as CropId[]).find(
          (key) => CROPS[key].en.toLowerCase() === cropName
        ) || 'onion'

        return {
          id: g.id,
          name: g.name,
          crop: cropKey,
          members: members.length,
          qty: members.reduce(
            (total, member) => total + Number(member.quantity || 0),
            0
          ),
          target: Number(g.target_quantity || 0),
          joined: members.some((m) => m.farmer_id === currentUser),
          hub: g.description || 'Local Collection',
        }
      })

      setGroups(mapped)
    } catch (err: any) {
      setError(err.message || 'Unable to load groups')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadGroups()
  }, [])

  // Always read the live session at action time instead of trusting React
  // state, which can still be null if the first load failed or was slow.
  async function getCurrentUserId(): Promise<string | null> {
    const { data, error } = await supabase.auth.getUser()
    if (error || !data.user) return null
    setUserId(data.user.id)
    return data.user.id
  }

  function describeError(err: any, fallback: string) {
    if (!err) return fallback
    const parts = [err.message, err.details, err.hint].filter(Boolean)
    return parts.length ? parts.join(' — ') : fallback
  }

  async function createGroup() {
    if (saving) return

    // Form validation
    const groupName = name.trim()

    if (!groupName) {
      notify('Enter a group name first.')
      return
    }

    if (groupName.length < 3) {
      notify('Group name must be at least 3 characters.')
      return
    }

    const currentUser = await getCurrentUserId()

    if (!currentUser) {
      notify('Please sign in before creating a group.')
      return
    }

    // Resolve the crop UUID (reload the crops list if it was not loaded yet)
    const cropName = CROPS[crop].en.toLowerCase()
    let cropId = cropIds[cropName]

    if (!cropId) {
      const { data: cropRows, error: cropError } = await supabase
        .from('crops')
        .select('id, name')

      if (cropError) {
        notify(describeError(cropError, 'Could not load crops.'))
        return
      }

      cropId = (cropRows || []).find(
        (c) => c.name?.toLowerCase() === cropName
      )?.id
    }

    if (!cropId) {
      notify(`"${CROPS[crop].en}" was not found in the crops table.`)
      return
    }

    setSaving(true)

    try {
      // 1. Create the group
      const { data: created, error: groupError } = await supabase
        .from('farmer_groups')
        .insert({
          name: groupName,
          crop_id: cropId,
          created_by: currentUser,
          target_quantity: 200,
          status: 'open',
          description: 'Local Collection',
        })
        .select('id')
        .single()

      if (groupError) throw groupError

      // 2. Add the creator as the first member
      const { error: joinError } = await supabase
        .from('group_members')
        .insert({
          group_id: created.id,
          farmer_id: currentUser,
          quantity: 0,
        })

      if (joinError) {
        // Do not leave an empty orphan group behind (best effort)
        await supabase.from('farmer_groups').delete().eq('id', created.id)
        throw joinError
      }

      setName('')
      await loadGroups(true)
      notify('Created new farmer group!')
    } catch (err: any) {
      console.error('createGroup failed:', err)
      notify(describeError(err, 'Could not create group.'))
    } finally {
      setSaving(false)
    }
  }

  async function toggleJoin(group: FarmerGroup) {
    const currentUser = await getCurrentUserId()

    if (!currentUser) {
      notify('Please sign in before joining a group.')
      return
    }

    setSaving(true)

    try {
      if (group.joined) {
        const { error } = await supabase
          .from('group_members')
          .delete()
          .eq('group_id', group.id)
          .eq('farmer_id', currentUser)

        if (error) throw error
        notify('Left group')
      } else {
        const { error } = await supabase
          .from('group_members')
          .insert({
            group_id: group.id,
            farmer_id: currentUser,
            quantity: 0,
          })

        if (error) throw error
        notify(`Joined ${group.name}`)
      }

      await loadGroups(true)
    } catch (err: any) {
      notify(describeError(err, 'Unable to update membership.'))
    } finally {
      setSaving(false)
    }
  }

  async function addQuantity(group: FarmerGroup) {
    const currentUser = await getCurrentUserId()

    if (!currentUser) {
      notify('Please sign in before adding harvest quantity.')
      return
    }

    const quantity = Number(add[group.id] || 0)

    if (quantity <= 0) {
      notify('Enter a valid quantity.')
      return
    }

    setSaving(true)

    try {
      const { data: membership, error: fetchError } = await supabase
        .from('group_members')
        .select('quantity')
        .eq('group_id', group.id)
        .eq('farmer_id', currentUser)
        .single()

      if (fetchError) throw fetchError

      const { error } = await supabase
        .from('group_members')
        .update({
          quantity: Number(membership.quantity || 0) + quantity,
        })
        .eq('group_id', group.id)
        .eq('farmer_id', currentUser)

      if (error) throw error

      setAdd((old) => ({ ...old, [group.id]: '' }))
      await loadGroups(true)
      notify(`Added ${quantity} quintals to ${group.name}`)
    } catch (err: any) {
      notify(describeError(err, 'Unable to update quantity.'))
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="p-3.5 pb-6">
      <div className="flex items-center justify-between mb-3">
        <div>
          <h2 className="text-xl font-extrabold tracking-tight">
            {tr(lang, 'groups')}
          </h2>
          <p className="text-xs text-muted">
            Pool harvest for bulk mandi transport & better rates
          </p>
        </div>
      </div>

      <div className="card flex gap-2 items-center">
        <input
          className="inp"
          placeholder={`New ${CROPS[crop][lang]} group name…`}
          value={name}
          maxLength={60}
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') createGroup()
          }}
        />
        <button
          type="button"
          className="btn shrink-0"
          disabled={saving}
          onClick={createGroup}
        >
          <PlusCircle size={15} />
          <span>{tr(lang, 'create')}</span>
        </button>
      </div>

      {!userId && (
        <p className="text-xs text-muted px-1 py-2">
          Sign in to create groups, join farmers and add your harvest quantity.
        </p>
      )}

      {loading && (
        <p className="text-center text-muted text-sm py-7">
          Loading farmer groups...
        </p>
      )}

      {error && (
        <p className="text-center text-red-500 text-sm py-5">{error}</p>
      )}

      {!loading && !error && groups.map((g) => {
        const pct = Math.min(
          100,
          Math.round((g.qty / Math.max(1, g.target)) * 100)
        )

        return (
          <div
            key={g.id}
            className={`card ${g.joined ? 'border-forest/40' : ''}`}
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <b className="text-[15.5px] font-extrabold">{g.name}</b>

                <div className="flex items-center gap-2 text-xs text-muted mt-0.5">
                  <span className="font-semibold text-forest">
                    {CROPS[g.crop][lang]}
                  </span>
                  <span>·</span>
                  <span className="inline-flex items-center gap-1">
                    <MapPin size={11} />
                    {g.hub}
                  </span>
                </div>
              </div>

              <div className="text-right">
                <div className="num text-[22px] font-extrabold text-forest leading-none">
                  {g.qty}
                  <span className="text-xs font-semibold text-muted">
                    /{g.target}q
                  </span>
                </div>
                <div className="text-[10.5px] font-semibold text-muted mt-1">
                  {tr(lang, 'target')}
                </div>
              </div>
            </div>

            <div className="mt-3">
              <div className="h-2 rounded-full bg-line overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#0f3d24] to-fresh transition-all duration-300"
                  style={{ width: `${pct}%` }}
                />
              </div>

              <div className="flex items-center justify-between mt-1.5 text-[11px] text-muted">
                <div className="flex items-center gap-1.5">
                  <Users size={12} />
                  <span className="font-semibold num">
                    {g.members} farmers
                  </span>
                </div>
                <span className="num font-bold text-forest">
                  {pct}% pooled
                </span>
              </div>
            </div>

            <div className="flex gap-2 mt-3 pt-2.5 border-t border-line/70">
              <button
                className={g.joined ? 'btn-o' : 'btn'}
                disabled={saving}
                onClick={() => toggleJoin(g)}
              >
                {g.joined && <CheckCircle2 size={14} />}
                <span>
                  {g.joined ? tr(lang, 'joined') : tr(lang, 'join')}
                </span>
              </button>

              {g.joined && (
                <>
                  <input
                    className="inp !w-24 num font-bold"
                    type="number"
                    min={1}
                    placeholder="Qty (q)"
                    value={add[g.id] || ''}
                    onChange={(e) =>
                      setAdd({ ...add, [g.id]: e.target.value })
                    }
                  />
                  <button
                    className="btn flex-1"
                    disabled={saving}
                    onClick={() => addQuantity(g)}
                  >
                    {tr(lang, 'add')}
                  </button>
                </>
              )}
            </div>
          </div>
        )
      })}

      {!loading && !error && !groups.length && (
        <p className="text-center text-muted text-sm py-7">
          {tr(lang, 'empty')}
        </p>
      )}
    </div>
  )
}
