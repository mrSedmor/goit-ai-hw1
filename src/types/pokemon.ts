export interface PokemonType {
  name: string
  /** Symbol icon URL from PokeAPI, or `null` when the type has none. */
  iconUrl: string | null
}

export interface Pokemon {
  id: number
  name: string
  imageUrl: string | null
  types: PokemonType[]
  /** Height in metres. */
  heightM: number
  /** Weight in kilograms. */
  weightKg: number
}

interface PokemonCardBase {
  /** Name from the list response; known even when the details failed. */
  name: string
  /** Details URL, used to retry one card. */
  url: string
}

/** One gallery card: loaded data, a failed load, or a retry in progress. */
export type PokemonCardState =
  | (PokemonCardBase & { status: 'loaded'; pokemon: Pokemon })
  | (PokemonCardBase & { status: 'error'; error: string })
  | (PokemonCardBase & { status: 'retrying' })

export interface PokemonPage {
  cards: PokemonCardState[]
  /** Total number of Pokémon the API reports. */
  total: number
  hasMore: boolean
}

/* Raw PokeAPI response shapes (only the fields this app reads). */

export interface NamedApiResource {
  name: string
  url: string
}

export interface ApiPokemonList {
  count: number
  next: string | null
  results: NamedApiResource[]
}

export interface ApiPokemon {
  id: number
  name: string
  height: number
  weight: number
  sprites: {
    front_default: string | null
    other?: {
      'official-artwork'?: {
        front_default: string | null
      }
    }
  }
  types: { slot: number; type: NamedApiResource }[]
}

export interface ApiType {
  name: string
  sprites?: Record<string, Record<string, { symbol_icon?: string | null } | undefined> | undefined>
}
