
import { createClient } from '@supabase/supabase-js';
import fs from 'node:fs';
import path from 'node:path';

const URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
const CONTACT = process.env.NOMINATIM_CONTACT;

if (!URL || !KEY || !CONTACT) {
  console.error('Missing Supabase URL, service key, or NOMINATIM_CONTACT');
  process.exit(1);
}

const supabase = createClient(URL, KEY, {
  auth: { persistSession: false }
});

const args = process.argv.slice(2);
const DRY_RUN = args.includes('--dry-run');
const RETRY = args.includes('--retry-not-found');
const limitArg = args.find(a => a.startsWith('--limit='));
const LIMIT = limitArg ? Number(limitArg.split('=')[1]) : Infinity;

if (!(LIMIT > 0)) {
  console.error('Invalid --limit value');
  process.exit(1);
}

const PROGRESS_FILE = path.resolve('.geocode-progress.json');
const LOG_FILE = path.resolve('geocode-mandis.log');

const sleep = ms => new Promise(r => setTimeout(r, ms));

function log(message) {
  const line = `[${new Date().toISOString()}] ${message}`;
  console.log(line);
  fs.appendFileSync(LOG_FILE, line + '\n');
}

function normalize(value) {
  return String(value || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function loadProgress() {
  try {
    return JSON.parse(fs.readFileSync(PROGRESS_FILE, 'utf8'));
  } catch {
    return { success: [], notFound: [], failed: [] };
  }
}

function saveProgress(p) {
  if (!DRY_RUN) {
    fs.writeFileSync(PROGRESS_FILE, JSON.stringify(p, null, 2));
  }
}

const DISTRICT_ALIASES = {
  amarawati: ['amravati', 'amarawati', 'amaravati'],
  amravati: ['amravati', 'amarawati', 'amaravati'],
  ahilyanagar: ['ahilyanagar', 'ahmednagar', 'ahmadnagar'],
  ahmednagar: ['ahilyanagar', 'ahmednagar', 'ahmadnagar'],
  dharashiv: ['dharashiv', 'osmanabad'],
  raigad: ['raigad', 'raigarh'],
};

const PLACE_ALIASES = {
  alibagh: 'Alibag',
  amarawati: 'Amravati',
  amrawati: 'Amravati',
};

function coreTokens(name) {
  const ignored = new Set([
    'apmc', 'market', 'yard', 'mandi',
    'fruit', 'frui', 'vegetable', 'veg',
    'produce', 'common'
  ]);

  return normalize(name)
    .split(' ')
    .filter(w => w.length > 2 && !ignored.has(w));
}

function getDistrict(location) {
  const parts = String(location || '').split(',').map(x => x.trim());
  if (parts.length > 1) {
    return normalize(parts[parts.length - 1]) === 'maharashtra'
      ? parts[0]
      : parts[parts.length - 1];
  }
  return parts[0] || '';
}

function aliasesFor(district) {
  return DISTRICT_ALIASES[normalize(district)] || [normalize(district)];
}

function buildExactQuery(row) {
  return `${row.name}, ${row.location}, India`;
}

function buildTownQuery(row) {
  const tokens = coreTokens(row.name);
  const district = getDistrict(row.location);

  let place = tokens.join(' ');
  place = PLACE_ALIASES[normalize(place)] || place;

  // If the mandi name is only a fruit/vegetable market,
  // use its district as the approximate town.
  if (!place) place = district;

  return `${place}, ${district}, Maharashtra, India`;
}

async function search(query) {
  const params = new URLSearchParams({
    q: query,
    format: 'jsonv2',
    addressdetails: '1',
    limit: '5',
    countrycodes: 'in'
  });

  const response = await fetch(
    `https://nominatim.openstreetmap.org/search?${params}`,
    {
      headers: {
        'User-Agent': `MandiMitraGeocoder/1.0 (${CONTACT})`,
        'Accept-Language': 'en'
      }
    }
  );

  if (!response.ok) {
    throw new Error(`Nominatim HTTP ${response.status}`);
  }

  return response.json();
}

function validState(result) {
  return normalize(result.address?.state) === 'maharashtra';
}

function validDistrict(result, location) {
  const aliases = aliasesFor(getDistrict(location));
  const address = result.address || {};

  const fields = [
    result.display_name,
    address.state_district,
    address.county,
    address.city,
    address.town,
    address.municipality
  ].map(normalize);

  return aliases.some(alias =>
    fields.some(field => field.includes(alias))
  );
}

function findExact(results, row) {
  const tokens = coreTokens(row.name);

  return results.find(result => {
    if (!validState(result) || !validDistrict(result, row.location)) {
      return false;
    }

    const display = normalize(result.display_name);
    const hasName = tokens.some(token => display.includes(token));

    const marketMention =
      /apmc|market yard|marketyard|mandi|agricultural produce market/
        .test(display);

    return hasName && marketMention;
  });
}

function findApproximate(results, row) {
  const tokens = coreTokens(row.name);

  return results.find(result => {
    if (!validState(result) || !validDistrict(result, row.location)) {
      return false;
    }

    const type = normalize(result.type);
    const category = normalize(result.category);
    const display = normalize(result.display_name);

    // Only accept a named settlement, not a district boundary.
    const settlement =
      category === 'place' &&
      ['city', 'town', 'village', 'suburb'].includes(type);

    if (!settlement) return false;

    return tokens.some(token => display.includes(token));
  });
}

async function main() {
  log(`Starting geocoding. Mode: ${DRY_RUN ? 'DRY RUN' : 'LIVE'}`);

  const progress = loadProgress();

  const { data: rows, error } = await supabase
    .from('mandis')
    .select('id,name,location,latitude,longitude,location_accuracy')
    .or('latitude.is.null,longitude.is.null')
    .order('name');

  if (error) throw error;

  const pending = rows.filter(row => {
    if (row.latitude != null || row.longitude != null) return false;
    if (progress.success.includes(row.id)) return false;
    if (!RETRY && progress.notFound.includes(row.id)) return false;
    return true;
  }).slice(0, LIMIT);

  log(`Pending mandis: ${pending.length}`);

  let exactCount = 0;
  let approximateCount = 0;
  let notFound = 0;
  let failed = 0;

  for (const [i, row] of pending.entries()) {
    log(`[${i + 1}/${pending.length}] ${row.name}`);

    try {
      // First attempt: actual APMC market.
      const exactQuery = buildExactQuery(row);
      log(`Exact search: ${exactQuery}`);

      const exactResults = await search(exactQuery);
      let match = findExact(exactResults, row);
      let accuracy = 'exact';

      await sleep(1100);

      // Second attempt: named town/city centre.
      if (!match) {
        const townQuery = buildTownQuery(row);
        log(`Town fallback: ${townQuery}`);

        const townResults = await search(townQuery);
        match = findApproximate(townResults, row);
        accuracy = 'approximate';

        await sleep(1100);
      }

      if (!match) {
        log(`NOT FOUND: ${row.name}`);
        notFound++;

        if (!progress.notFound.includes(row.id)) {
          progress.notFound.push(row.id);
        }

        saveProgress(progress);
        continue;
      }

      const latitude = Number(match.lat);
      const longitude = Number(match.lon);

      if (
        !Number.isFinite(latitude) ||
        !Number.isFinite(longitude) ||
        latitude < 8 || latitude > 38 ||
        longitude < 68 || longitude > 98
      ) {
        throw new Error('Invalid India coordinates');
      }

      log(
        `${accuracy.toUpperCase()}: ${row.name} => ${latitude}, ${longitude}`
      );
      log(`OSM location: ${match.display_name}`);

      if (!DRY_RUN) {
        const { data: updated, error: updateError } = await supabase
          .from('mandis')
          .update({
            latitude,
            longitude,
            location_accuracy: accuracy
          })
          .eq('id', row.id)
          .is('latitude', null)
          .is('longitude', null)
          .select('id');

        if (updateError) throw updateError;

        if (!updated?.length) {
          log(`SKIPPED: ${row.name} - coordinates already changed`);
          continue;
        }

        progress.success.push(row.id);
        progress.notFound = progress.notFound.filter(id => id !== row.id);
        progress.failed = progress.failed.filter(id => id !== row.id);
        saveProgress(progress);
      }

      if (accuracy === 'exact') exactCount++;
      else approximateCount++;

    } catch (err) {
      failed++;
      log(`ERROR: ${row.name}: ${err.message}`);

      if (!progress.failed.includes(row.id)) {
        progress.failed.push(row.id);
      }

      saveProgress(progress);
    }
  }

  log('========== SUMMARY ==========');
  log(`Processed: ${pending.length}`);
  log(`Exact: ${exactCount}`);
  log(`Approximate: ${approximateCount}`);
  log(`Not found: ${notFound}`);
  log(`Failed: ${failed}`);
  log(`Mode: ${DRY_RUN ? 'DRY RUN' : 'LIVE'}`);
  log('==============================');
}

main().catch(error => {
  console.error(error);
  process.exit(1);
});
