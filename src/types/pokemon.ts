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

export interface PokemonStat {
  name: string
  value: number
}

export interface PokemonAbility {
  name: string
  isHidden: boolean
  /** Short English description, or `null` when PokeAPI has none. */
  description: string | null
}

/** A Pokémon (evolution stage or form) shown as a small picture that opens its details. */
export interface PokemonLink {
  id: number
  name: string
  /** Details URL: `/pokemon/{id}/`. */
  url: string
  imageUrl: string
}

export interface EvolutionStage extends PokemonLink {
  /** How the previous stage evolves into this one; `null` for the first stage or when unknown. */
  condition: string | null
}

export interface EncounterLocation {
  name: string
  games: string[]
  methods: string[]
  minLevel: number
  maxLevel: number
  /** Highest encounter chance in percent. */
  maxChance: number
}

export type DamageMultiplier = 4 | 2 | 0.5 | 0.25 | 0

/** Attacking types grouped by the damage they deal; only non-empty groups are present. */
export type TypeMatchups = { multiplier: DamageMultiplier; types: string[] }[]

/** Parts of the details loaded by their own request; a failed one is left out. */
export type DetailsSection = 'abilities' | 'matchups' | 'evolution' | 'locations'

export interface PokemonDetails {
  pokemon: Pokemon
  /** Id of the species; its evolution stage is highlighted, also for other forms. */
  speciesId: number
  /** Optional fields are left out when PokeAPI has no value. */
  description?: string
  genus?: string
  generation?: string
  habitat?: string
  baseExperience?: number
  captureRate?: number
  rarity: ('Legendary' | 'Mythical' | 'Baby')[]
  stats: PokemonStat[]
  abilities: PokemonAbility[]
  matchups: TypeMatchups
  /**
   * Branches, each from the first stage to a last one:
   * `[[eevee, vaporeon], [eevee, jolteon], …]`; empty when the Pokémon does not evolve.
   */
  evolution: EvolutionStage[][]
  forms: PokemonLink[]
  locations: EncounterLocation[]
  failedSections: DetailsSection[]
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
  base_experience?: number | null
  abilities?: { is_hidden: boolean; slot: number; ability: NamedApiResource }[]
  stats?: { base_stat: number; stat: NamedApiResource }[]
  species?: NamedApiResource
}

export interface ApiDamageRelations {
  double_damage_from: NamedApiResource[]
  half_damage_from: NamedApiResource[]
  no_damage_from: NamedApiResource[]
}

export interface ApiType {
  name: string
  sprites?: Record<string, Record<string, { symbol_icon?: string | null } | undefined> | undefined>
  damage_relations?: ApiDamageRelations
}

interface ApiLanguageEntry {
  language: NamedApiResource
}

export interface ApiPokemonSpecies {
  id: number
  name: string
  capture_rate: number | null
  is_baby: boolean
  is_legendary: boolean
  is_mythical: boolean
  flavor_text_entries: (ApiLanguageEntry & { flavor_text: string })[]
  genera: (ApiLanguageEntry & { genus: string })[]
  generation: NamedApiResource | null
  habitat: NamedApiResource | null
  evolution_chain: { url: string } | null
  varieties: { is_default: boolean; pokemon: NamedApiResource }[]
}

export interface ApiAbility {
  name: string
  effect_entries: (ApiLanguageEntry & { short_effect?: string; effect?: string })[]
  flavor_text_entries: (ApiLanguageEntry & { flavor_text: string })[]
}

/** One way to evolve; PokeAPI leaves the unused fields `null`, `false` or `""`. */
export interface ApiEvolutionDetail {
  trigger: NamedApiResource | null
  min_level?: number | null
  item?: NamedApiResource | null
  held_item?: NamedApiResource | null
  known_move?: NamedApiResource | null
  known_move_type?: NamedApiResource | null
  location?: NamedApiResource | null
  min_happiness?: number | null
  min_beauty?: number | null
  min_affection?: number | null
  needs_overworld_rain?: boolean
  party_species?: NamedApiResource | null
  party_type?: NamedApiResource | null
  relative_physical_stats?: number | null
  time_of_day?: string
  trade_species?: NamedApiResource | null
  turn_upside_down?: boolean
  gender?: number | null
  region?: NamedApiResource | null
}

export interface ApiChainLink {
  species: NamedApiResource
  evolution_details: ApiEvolutionDetail[]
  evolves_to: ApiChainLink[]
}

export interface ApiEvolutionChain {
  chain: ApiChainLink
}

export interface ApiEncounter {
  location_area: NamedApiResource
  version_details: {
    version: NamedApiResource
    max_chance: number
    encounter_details: {
      min_level: number
      max_level: number
      chance: number
      method: NamedApiResource
    }[]
  }[]
}
