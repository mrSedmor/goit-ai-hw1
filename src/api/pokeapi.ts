import type {
  ApiPokemon,
  ApiPokemonList,
  ApiType,
  Pokemon,
  PokemonCardState,
  PokemonPage,
  PokemonType,
} from '@/types/pokemon'

export const API_BASE = 'https://pokeapi.co/api/v2'

/** A request that gets no full answer in this time fails, so the user can retry it. */
export const REQUEST_TIMEOUT_MS = 10_000

async function getJson<T>(url: string): Promise<T> {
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

const typeIconCache = new Map<string, Promise<string | null>>()

/**
 * Loads the symbol icon of a type once per session. A failed request gives `null`
 * and is not cached, so the next card with this type tries again.
 */
export function fetchTypeIcon(typeName: string): Promise<string | null> {
  let cached = typeIconCache.get(typeName)
  if (!cached) {
    cached = getJson<ApiType>(`${API_BASE}/type/${typeName}`)
      .then(getTypeIconUrl)
      .catch(() => {
        typeIconCache.delete(typeName)
        return null
      })
    typeIconCache.set(typeName, cached)
  }
  return cached
}

/** Test helper: forget cached type icons. */
export function clearTypeIconCache(): void {
  typeIconCache.clear()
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

export async function fetchPokemonPage(offset: number, limit: number): Promise<PokemonPage> {
  const list = await getJson<ApiPokemonList>(`${API_BASE}/pokemon?limit=${limit}&offset=${offset}`)
  const results = await Promise.allSettled(list.results.map((entry) => fetchPokemon(entry.url)))
  const cards = list.results.map(({ name, url }, index): PokemonCardState => {
    const result = results[index]
    if (result?.status === 'fulfilled')
      return { status: 'loaded', name, url, pokemon: result.value }
    return { status: 'error', name, url, error: errorMessage(result?.reason) }
  })
  return {
    cards,
    total: list.count,
    hasMore: list.next !== null,
  }
}
