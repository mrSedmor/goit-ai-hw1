import type {
  ApiPokemon,
  ApiPokemonList,
  ApiType,
  NamedApiResource,
  Pokemon,
  PokemonCardState,
  PokemonPage,
  PokemonType,
} from '@/types/pokemon'

export const API_BASE = 'https://pokeapi.co/api/v2'

/** A request that gets no full answer in this time fails, so the user can retry it. */
export const REQUEST_TIMEOUT_MS = 10_000

export async function getJson<T>(url: string): Promise<T> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS)
  try {
    const response = await fetch(url, { signal: controller.signal })
    if (!response.ok) {
      throw new Error(`PokeAPI request failed: ${response.status} ${response.statusText}`.trim())
    }
    return (await response.json()) as T
  } catch (err) {
    if (controller.signal.aborted) {
      throw new Error(`PokeAPI request timed out after ${REQUEST_TIMEOUT_MS / 1000} s`)
    }
    throw err
  } finally {
    clearTimeout(timer)
  }
}

export function errorMessage(err: unknown): string {
  return err instanceof Error ? err.message : 'Unknown error'
}

/** PokeAPI height is in decimetres. */
export function decimetresToMetres(value: number): number {
  return value / 10
}

/** PokeAPI weight is in hectograms. */
export function hectogramsToKilograms(value: number): number {
  return value / 10
}

export function getTypeIconUrl(type: ApiType): string | null {
  return type.sprites?.['generation-ix']?.['scarlet-violet']?.symbol_icon ?? null
}

const typeCache = new Map<string, Promise<ApiType>>()

/**
 * Loads a type once per session: its icon and damage relations.
 * A failed request is not cached, so the next caller tries again.
 */
export function fetchType(typeName: string): Promise<ApiType> {
  let cached = typeCache.get(typeName)
  if (!cached) {
    const request = getJson<ApiType>(`${API_BASE}/type/${typeName}`).catch((err: unknown) => {
      if (typeCache.get(typeName) === request) typeCache.delete(typeName)
      throw err
    })
    cached = request
    typeCache.set(typeName, cached)
  }
  return cached
}

/** The symbol icon of a type; a failed request gives `null`. */
export function fetchTypeIcon(typeName: string): Promise<string | null> {
  return fetchType(typeName)
    .then(getTypeIconUrl)
    .catch(() => null)
}

/** Test helper: forget cached types and their icons. */
export function clearTypeIconCache(): void {
  typeCache.clear()
}

export function mapPokemon(raw: ApiPokemon, types: PokemonType[]): Pokemon {
  return {
    id: raw.id,
    name: raw.name,
    imageUrl: raw.sprites.other?.['official-artwork']?.front_default ?? raw.sprites.front_default,
    types,
    heightM: decimetresToMetres(raw.height),
    weightKg: hectogramsToKilograms(raw.weight),
  }
}

export async function fetchPokemon(url: string): Promise<Pokemon> {
  const raw = await getJson<ApiPokemon>(url)
  const sortedTypes = [...raw.types].sort((a, b) => a.slot - b.slot)
  const types = await Promise.all(
    sortedTypes.map(async ({ type }) => ({
      name: type.name,
      iconUrl: await fetchTypeIcon(type.name),
    })),
  )
  return mapPokemon(raw, types)
}

/** Loads the details of each entry; a failed entry becomes an error card. */
export async function fetchPokemonCards(entries: NamedApiResource[]): Promise<PokemonCardState[]> {
  const results = await Promise.allSettled(entries.map((entry) => fetchPokemon(entry.url)))
  return entries.map(({ name, url }, index): PokemonCardState => {
    const result = results[index]
    if (result?.status === 'fulfilled')
      return { status: 'loaded', name, url, pokemon: result.value }
    return { status: 'error', name, url, error: errorMessage(result?.reason) }
  })
}

export async function fetchPokemonPage(offset: number, limit: number): Promise<PokemonPage> {
  const list = await getJson<ApiPokemonList>(`${API_BASE}/pokemon?limit=${limit}&offset=${offset}`)
  return {
    cards: await fetchPokemonCards(list.results),
    total: list.count,
    hasMore: list.next !== null,
  }
}

/** Larger than the number of Pokémon, so one request returns every name. */
export const ALL_POKEMON_LIMIT = 100_000

let allNamesCache: Promise<NamedApiResource[]> | null = null

/**
 * Loads the names and URLs of all Pokémon once per session. PokeAPI has no
 * search by name, so the search filters this list. A failed request is not cached.
 */
export function fetchAllPokemonNames(): Promise<NamedApiResource[]> {
  if (!allNamesCache) {
    const request = getJson<ApiPokemonList>(`${API_BASE}/pokemon?limit=${ALL_POKEMON_LIMIT}`)
      .then((list) => list.results)
      .catch((err: unknown) => {
        if (allNamesCache === request) allNamesCache = null
        throw err
      })
    allNamesCache = request
  }
  return allNamesCache
}

/** Test helper: forget the cached list of names. */
export function clearPokemonNamesCache(): void {
  allNamesCache = null
}

/**
 * PokeAPI names use only `a-z`, `0-9` and `-` (e.g. `mr-mime`, `farfetchd`, `flabebe`).
 * So the query loses accents and punctuation, and its spaces become `-`.
 */
export function normalizeQuery(query: string): string {
  return query
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
}

/** False when the query has nothing a PokeAPI name can contain, e.g. `Пікачу` or `!!!`. */
export function isSearchableQuery(query: string): boolean {
  return normalizeQuery(query) !== ''
}

/**
 * One page of the Pokémon whose name contains the query, case ignored.
 * A query with nothing searchable in it matches no Pokémon.
 */
export async function fetchPokemonSearchPage(
  query: string,
  offset: number,
  limit: number,
): Promise<PokemonPage> {
  const needle = normalizeQuery(query)
  if (!needle) return { cards: [], total: 0, hasMore: false }
  const names = await fetchAllPokemonNames()
  const matches = names.filter((entry) => entry.name.includes(needle))
  return {
    cards: await fetchPokemonCards(matches.slice(offset, offset + limit)),
    total: matches.length,
    hasMore: offset + limit < matches.length,
  }
}
