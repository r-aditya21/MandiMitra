
import { NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabaseAdmin'

const CROPS = [
  'Amla(Nelli Kai)', 'Apple', 'Banana', 'Beans', 'Beetroot',
  'Bengal Gram(Gram)(Whole)', 'Bhindi(Ladies Finger)',
  'Bitter gourd', 'Black Gram(Urd Beans)(Whole)', 'Bottle gourd',
  'Brinjal', 'Cabbage', 'Carrot', 'Cauliflower', 'Chikoos(Sapota)',
  'Chilly Capsicum', 'Coriander(Leaves)', 'Cucumbar(Kheera)',
  'Drumstick', 'Elephant Yam(Suran)/Amorphophallus', 'Garlic',
  'Ginger(Green)', 'Grapes', 'Green Chilli', 'Green Peas', 'Guar',
  'Guava', 'Jack Fruit(Ripe)', 'Karbuja(Musk Melon)', 'Lime',
  'Little gourd(Kundru)', 'Maize', 'Mango(Raw-Ripe)', 'Methi(Leaves)',
  'Mint(Pudina)', 'Mousambi(Sweet Lime)', 'Onion', 'Onion Green',
  'Orange', 'Paddy(Common)', 'Papaya', 'Peas Wet', 'Pineapple',
  'Plum', 'Pointed gourd(Parval)', 'Pomegranate', 'Potato',
  'Pumpkin', 'Raddish', 'Rajgir', 'Ridgeguard(Tori)', 'Seetapal',
  'Snakeguard', 'Soyabean', 'Spinach', 'Sweet Potato',
  'Sweet Pumpkin', 'Tender Coconut', 'Tomato', 'Water Melon',
]

const ALIASES: Record<string, string> = {
  soyabean: 'soybean',
  'paddy(common)': 'rice',
}

function normalizeName(name: string) {
  return name.toLowerCase().replace(/[^a-z0-9]/g, '')
}

function mandiKey(name: string, district: string) {
  return `${normalizeName(name)}_${normalizeName(district)}`
}

export async function GET(request: Request) {
  const authHeader = request.headers.get('authorization')

  if (
    !process.env.MANDI_IMPORT_SECRET ||
    authHeader !== `Bearer ${process.env.MANDI_IMPORT_SECRET}`
  ) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  try {
    const { data: crops, error: cropError } =
      await supabaseAdmin.from('crops').select('id, name')

    if (cropError) throw cropError

    const { data: mandis, error: mandiError } =
      await supabaseAdmin.from('mandis').select('id, name, location')

    if (mandiError) throw mandiError

    const cropMap = new Map(
      (crops ?? []).map(c => [c.name.toLowerCase(), c.id])
    )

    // Identify existing mandis using market + district
    const mandiMap = new Map(
      (mandis ?? []).map(m => {
        const district = String(m.location ?? '').split(',')[0].trim()
        return [mandiKey(m.name, district), m.id]
      })
    )

    const allRows: any[] = []
    const fetchErrors: string[] = []

    // Fetch Maharashtra prices for each commodity
    for (const crop of CROPS) {
      console.log(`Fetching prices for: ${crop}`)

      const params = new URLSearchParams({
        commodity: crop,
        state: 'Maharashtra',
        limit: '1000',
      })

      try {
        const response = await fetch(
          `https://api.dharun.dev/v1/mandi?${params.toString()}`,
          { cache: 'no-store' }
        )

        if (!response.ok) {
          fetchErrors.push(crop)
          console.error(`Failed fetching ${crop}: ${response.status}`)
          continue
        }

        const result = await response.json()
        const rows = result.data ?? []

        allRows.push(...rows)

        console.log(`Received ${rows.length} records for ${crop}`)
      } catch (error) {
        fetchErrors.push(crop)
        console.error(`Fetch error for ${crop}:`, error)
      }
    }

    let newMandis = 0
    let insertedPrices = 0
    let skippedPrices = 0
    let invalidRows = 0

    const grouped = new Map<string, any>()

    for (const row of allRows) {
      const commodityName = String(row.commodity ?? '').toLowerCase()
      const cropName = ALIASES[commodityName] ?? commodityName
      const cropId = cropMap.get(cropName)

      const min = Number(row.min_price)
      const max = Number(row.max_price)
      const modal = Number(row.modal_price)

      const district = String(row.district ?? 'Unknown District').trim()

      if (
        !cropId ||
        !row.market ||
        !row.date ||
        !Number.isFinite(min) ||
        !Number.isFinite(max) ||
        !Number.isFinite(modal) ||
        min < 0 ||
        max < min ||
        modal < 0
      ) {
        invalidRows++
        continue
      }

      // Match mandi by both market and district
      const marketKey = mandiKey(row.market, district)

      let mandiId = mandiMap.get(marketKey)

      if (!mandiId) {
        const { data: newMandi, error } = await supabaseAdmin
          .from('mandis')
          .insert({
            name: row.market,
            location: `${district}, Maharashtra`,
            latitude: null,
            longitude: null,
          })
          .select('id')
          .single()

        if (error) throw error

        mandiId = newMandi.id
        mandiMap.set(marketKey, mandiId)
        newMandis++
      }

      const key = `${mandiId}_${cropId}_${row.date}`

      const existing = grouped.get(key) ?? {
        mandiId,
        cropId,
        date: row.date,
        min,
        max,
        modalTotal: 0,
        count: 0,
      }

      existing.min = Math.min(existing.min, min)
      existing.max = Math.max(existing.max, max)
      existing.modalTotal += modal
      existing.count++

      grouped.set(key, existing)
    }

    // Insert prices while skipping existing records
    for (const item of grouped.values()) {
      const start = `${item.date}T00:00:00.000Z`
      const end = new Date(
        new Date(start).getTime() + 86400000
      ).toISOString()

      const { data: existing, error: checkError } =
        await supabaseAdmin
          .from('market_prices')
          .select('id')
          .eq('mandi_id', item.mandiId)
          .eq('crop_id', item.cropId)
          .gte('recorded_at', start)
          .lt('recorded_at', end)
          .limit(1)

      if (checkError) throw checkError

      if (existing?.length) {
        skippedPrices++
        continue
      }

      const { error: insertError } =
        await supabaseAdmin
          .from('market_prices')
          .insert({
            mandi_id: item.mandiId,
            crop_id: item.cropId,
            min_price: item.min,
            max_price: item.max,
            modal_price: Math.round(
              item.modalTotal / item.count
            ),
            recorded_at: `${item.date}T12:00:00.000Z`,
          })

      if (insertError) throw insertError

      insertedPrices++
    }

    return NextResponse.json({
      success: fetchErrors.length === 0,
      requestedCrops: CROPS.length,
      fetchedRecords: allRows.length,
      failedCrops: fetchErrors,
      invalidRows,
      newMandis,
      insertedPrices,
      skippedPrices,
      message: 'Maharashtra mandi import completed',
    })

  } catch (error: any) {
    console.error('Mandi import error:', error)

    return NextResponse.json(
      { success: false, error: error.message },
      { status: 500 }
    )
  }
}
