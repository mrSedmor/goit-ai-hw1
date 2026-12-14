import { API_BASE, fetchType, getJson, getTypeIconUrl, mapPokemon } from '@/api/pokeapi'
import type {
  ApiAbility,
  ApiChainLink,
  ApiEncounter,
  ApiEvolutionChain,
  ApiEvolutionDetail,
  ApiPokemon,
  ApiPokemonSpecies,
  ApiType,
  DamageMultiplier,
  DetailsSection,
  EncounterLocation,
  EvolutionStage,
  NamedApiResource,
  PokemonAbility,
  PokemonDetails,
  PokemonLink,
  PokemonStat,
  TypeMatchups,
} from '@/types/pokemon'

const ARTWORK_BASE =
  'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork'

/** `kanto-route-2` → `Kanto Route 2`. */
export function formatApiName(name: string): string {
  return name
    .split('-')
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ')
}

/** The id at the end of a PokeAPI resource URL, e.g. `…/pokemon-species/25/` → 25. */
export function idFromUrl(url: string): number | null {
  const match = /\/(\d+)\/?$/.exec(url)
  return match ? Number(match[1]) : null
}

/** Official artwork by Pokémon id; PokeAPI uses this URL pattern for `official-artwork`. */
export function artworkUrl(id: number): string {
  return `${ARTWORK_BASE}/${id}.png`
}

/**
 * A link to a Pokémon from a species or Pokémon resource. The default Pokémon of a
 * species has the species id, so both give `/pokemon/{id}/`.
 */
export function toPokemonLink(resource: NamedApiResource): PokemonLink | null {
  const id = idFromUrl(resource.url)
  if (id === null) return null
  return { id, name: resource.name, url: `${API_BASE}/pokemon/${id}/`, imageUrl: artworkUrl(id) }
}

/** Joins the line breaks and soft hyphens of game texts into one line. */
export function cleanText(text: string): string {
  return text.replace(/­\s*/g, '').replace(/\s+/g, ' ').trim()
}

interface LanguageEntry {
  language: { name: string }
}

/** The last English entry with text; `null` when there is none. */
export function pickEnglish<T extends LanguageEntry>(
  entries: T[],
  getText: (entry: T) => string | undefined,
): string | null {
  for (let i = entries.length - 1; i >= 0; i -= 1) {
    const entry = entries[i]
    if (entry?.language.name !== 'en') continue
    const text = cleanText(getText(entry) ?? '')
    if (text) return text
  }
  return null
}

const ROMAN = /^generation-([ivx]+)$/

/** `generation-ix` → `Generation IX`. */
export function formatGeneration(name: string): string {
  const match = ROMAN.exec(name)
  return match?.[1] ? `Generation ${match[1].toUpperCase()}` : formatApiName(name)
}

const STAT_LABELS: Record<string, string> = {
  hp: 'HP',
  attack: 'Attack',
  defense: 'Defense',
  'special-attack': 'Sp. Atk',
  'special-defense': 'Sp. Def',
  speed: 'Speed',
}

export function mapStats(stats: ApiPokemon['stats'] = []): PokemonStat[] {
  return stats.map(({ base_stat, stat }) => ({
    name: STAT_LABELS[stat.name] ?? formatApiName(stat.name),
    value: base_stat,
  }))
}

export function mapAbility(
  name: string,
  isHidden: boolean,
  api: ApiAbility | null,
): PokemonAbility {
  const description = api
    ? (pickEnglish(api.effect_entries, (e) => e.short_effect) ??
      pickEnglish(api.flavor_text_entries, (e) => e.flavor_text))
    : null
  return { name: formatApiName(name), isHidden, description }
}

const MULTIPLIER_ORDER: DamageMultiplier[] = [4, 2, 0.5, 0.25, 0]

/** Damage each attacking type deals to a Pokémon of these types; neutral (×1) is left out. */
export function computeTypeMatchups(types: ApiType[]): TypeMatchups {
  const multipliers = new Map<string, number>()
  const apply = (list: NamedApiResource[], factor: number) => {
    for (const { name } of list) multipliers.set(name, (multipliers.get(name) ?? 1) * factor)
  }
  for (const type of types) {
    const relations = type.damage_relations
    if (!relations) throw new Error(`Type ${type.name} has no damage relations`)
    apply(relations.double_damage_from, 2)
    apply(relations.half_damage_from, 0.5)
    apply(relations.no_damage_from, 0)
  }
  return MULTIPLIER_ORDER.map((multiplier) => ({
    multiplier,
    types: [...multipliers]
      .filter(([, value]) => value === multiplier)
      .map(([name]) => name)
      .sort(),
  })).filter((group) => group.types.length > 0)
}

function formatTimeOfDay(time: string): string {
  if (time === 'day') return 'during the day'
  if (time === 'night') return 'at night'
  return `at ${formatApiName(time).toLowerCase()}`
}

const RELATIVE_STATS: Record<number, string> = {
  1: 'with Attack higher than Defense',
  0: 'with Attack equal to Defense',
  [-1]: 'with Attack lower than Defense',
}

/** One way to evolve as text, e.g. `Level up with friendship 220+ during the day`. */
export function formatEvolutionDetail(detail: ApiEvolutionDetail): string | null {
  const name = (resource: NamedApiResource) => formatApiName(resource.name)
  const parts: string[] = []
  const trigger = detail.trigger?.name

  if (trigger === 'level-up') {
    parts.push(detail.min_level ? `Level ${detail.min_level}` : 'Level up')
  } else if (trigger === 'use-item' && detail.item) {
    parts.push(`Use ${name(detail.item)}`)
  } else if (trigger) {
    parts.push(formatApiName(trigger))
    if (detail.min_level) parts.push(`at level ${detail.min_level}`)
  }
  if (detail.item && trigger !== 'use-item') parts.push(`with ${name(detail.item)}`)
  if (detail.held_item) parts.push(`holding ${name(detail.held_item)}`)
  if (detail.trade_species) parts.push(`for ${name(detail.trade_species)}`)
  if (detail.known_move) parts.push(`knowing ${name(detail.known_move)}`)
  if (detail.known_move_type) parts.push(`knowing a ${name(detail.known_move_type)}-type move`)
  if (detail.min_happiness) parts.push(`with friendship ${detail.min_happiness}+`)
  if (detail.min_affection) parts.push(`with affection ${detail.min_affection}+`)
  if (detail.min_beauty) parts.push(`with beauty ${detail.min_beauty}+`)
  if (detail.party_species) parts.push(`with ${name(detail.party_species)} in the party`)
  if (detail.party_type) parts.push(`with a ${name(detail.party_type)}-type Pokémon in the party`)
  if (detail.relative_physical_stats != null) {
    const text = RELATIVE_STATS[detail.relative_physical_stats]
    if (text) parts.push(text)
  }
  if (detail.gender === 1) parts.push('(female)')
  if (detail.gender === 2) parts.push('(male)')
  if (detail.location) parts.push(`at ${name(detail.location)}`)
  if (detail.time_of_day) parts.push(formatTimeOfDay(detail.time_of_day))
  if (detail.needs_overworld_rain) parts.push('while it rains')
  if (detail.turn_upside_down) parts.push('with the console upside down')
  if (detail.region) parts.push(`in ${name(detail.region)}`)

  return parts.length ? parts.join(' ') : null
}

/**
 * All ways to evolve into a stage, joined with `or`; `null` when none is known.
 * Ways that differ only by location become one: `Level up at A, B, C`.
 */
export function formatEvolutionCondition(details: ApiEvolutionDetail[]): string | null {
  const byText = new Map<string, { anywhere: boolean; locations: string[] }>()
  for (const detail of details) {
    const text = formatEvolutionDetail({ ...detail, location: null })
    if (!text) continue
    const entry = byText.get(text) ?? { anywhere: false, locations: [] }
    byText.set(text, entry)
    const location = detail.location ? formatApiName(detail.location.name) : null
    if (!location) entry.anywhere = true
    else if (!entry.locations.includes(location)) entry.locations.push(location)
  }
  const texts = [...byText].flatMap(([text, { anywhere, locations }]) => [
    ...(anywhere ? [text] : []),
    ...(locations.length ? [`${text} at ${locations.join(', ')}`] : []),
  ])
  if (!texts.length) return null
  return texts
    .map((text, index) => (index === 0 ? text : text.charAt(0).toLowerCase() + text.slice(1)))
    .join(' or ')
}

/**
 * Branches of the chain: each path from the first stage to a last stage, e.g.
 * `[[wurmple, silcoon, beautifly], [wurmple, cascoon, dustox]]`.
 * A chain with one stage gives `[]`: the Pokémon does not evolve.
 */
export function evolutionBranches(chain: ApiChainLink): EvolutionStage[][] {
  const branches: EvolutionStage[][] = []
  const walk = (link: ApiChainLink, path: EvolutionStage[]): void => {
    const pokemonLink = toPokemonLink(link.species)
    const next = pokemonLink
      ? [...path, { ...pokemonLink, condition: formatEvolutionCondition(link.evolution_details) }]
      : path
    if (link.evolves_to.length) link.evolves_to.forEach((child) => walk(child, next))
    else if (next.length) branches.push(next)
  }
  walk(chain, [])
  return branches.some((branch) => branch.length > 1) ? branches : []
}

/** The other Pokémon of the species: Mega, regional, Gigantamax and other forms. */
export function mapForms(species: ApiPokemonSpecies, currentId: number): PokemonLink[] {
  return species.varieties
    .map((variety) => toPokemonLink(variety.pokemon))
    .filter((link): link is PokemonLink => link !== null && link.id !== currentId)
}

/** `trophy-garden-area` → `Trophy Garden`. */
function formatLocationArea(name: string): string {
  return formatApiName(name.replace(/-area$/, ''))
}

/** One entry per location area with its games, methods, level range and highest chance. */
export function groupEncounters(encounters: ApiEncounter[]): EncounterLocation[] {
  const byName = new Map<string, EncounterLocation>()
  for (const encounter of encounters) {
    const name = formatLocationArea(encounter.location_area.name)
    let location = byName.get(name)
    for (const version of encounter.version_details) {
      for (const detail of version.encounter_details) {
        if (!location) {
          location = {
            name,
            games: [],
            methods: [],
            minLevel: detail.min_level,
            maxLevel: detail.max_level,
            maxChance: 0,
          }
          byName.set(name, location)
        }
        const game = formatApiName(version.version.name)
        if (!location.games.includes(game)) location.games.push(game)
        const method = formatApiName(detail.method.name)
        if (!location.methods.includes(method)) location.methods.push(method)
        location.minLevel = Math.min(location.minLevel, detail.min_level)
        location.maxLevel = Math.max(location.maxLevel, detail.max_level)
      }
      if (location) location.maxChance = Math.max(location.maxChance, version.max_chance)
    }
  }
  return [...byName.values()]
}

function rarityOf(species: ApiPokemonSpecies): PokemonDetails['rarity'] {
  const rarity: PokemonDetails['rarity'] = []
  if (species.is_legendary) rarity.push('Legendary')
  if (species.is_mythical) rarity.push('Mythical')
  if (species.is_baby) rarity.push('Baby')
  return rarity
}

/** Settles a request: its value, or `null` and the section marked as failed. */
async function optional<T>(
  request: Promise<T>,
  section: DetailsSection,
  failed: Set<DetailsSection>,
): Promise<T | null> {
  try {
    return await request
  } catch {
    failed.add(section)
    return null
  }
}

/**
 * Loads everything the details window shows. The Pokémon and its species are required:
 * if one fails, the promise rejects. Any other failed request leaves its section empty
 * and lists it in `failedSections`.
 */
export async function loadPokemonDetails(url: string): Promise<PokemonDetails> {
  const raw = await getJson<ApiPokemon>(url)
  const speciesUrl = raw.species?.url ?? `${API_BASE}/pokemon-species/${raw.id}/`
  const failed = new Set<DetailsSection>()
  const sortedTypes = [...raw.types].sort((a, b) => a.slot - b.slot)
  const typeRequests = sortedTypes.map(({ type }) => fetchType(type.name))

  const [species, typeResults, abilities, locations] = await Promise.all([
    getJson<ApiPokemonSpecies>(speciesUrl),
    Promise.allSettled(typeRequests),
    Promise.all(
      [...(raw.abilities ?? [])]
        .sort((a, b) => a.slot - b.slot)
        .map(async ({ ability, is_hidden }) =>
          mapAbility(
            ability.name,
            is_hidden,
            await optional(getJson<ApiAbility>(ability.url), 'abilities', failed),
          ),
        ),
    ),
    optional(
      getJson<ApiEncounter[]>(`${API_BASE}/pokemon/${raw.id}/encounters`),
      'locations',
      failed,
    ),
  ])

  const chain = species.evolution_chain
    ? await optional(getJson<ApiEvolutionChain>(species.evolution_chain.url), 'evolution', failed)
    : null

  const types = sortedTypes.map(({ type }, index) => {
    const result = typeResults[index]
    return {
      name: type.name,
      iconUrl: result?.status === 'fulfilled' ? getTypeIconUrl(result.value) : null,
    }
  })
  const loadedTypes = typeResults.flatMap((r) => (r.status === 'fulfilled' ? [r.value] : []))
  let matchups: TypeMatchups = []
  if (loadedTypes.length === typeResults.length) {
    try {
      matchups = computeTypeMatchups(loadedTypes)
    } catch {
      failed.add('matchups')
    }
  } else {
    failed.add('matchups')
  }

  const details: PokemonDetails = {
    pokemon: mapPokemon(raw, types),
    speciesId: species.id,
    rarity: rarityOf(species),
    stats: mapStats(raw.stats),
    abilities,
    matchups,
    evolution: chain ? evolutionBranches(chain.chain) : [],
    forms: mapForms(species, raw.id),
    locations: locations ? groupEncounters(locations) : [],
    failedSections: [...failed],
  }
  const description = pickEnglish(species.flavor_text_entries, (e) => e.flavor_text)
  if (description) details.description = description
  const genus = pickEnglish(species.genera, (e) => e.genus)
  if (genus) details.genus = genus
  if (species.generation) details.generation = formatGeneration(species.generation.name)
  if (species.habitat) details.habitat = formatApiName(species.habitat.name)
  if (typeof raw.base_experience === 'number') details.baseExperience = raw.base_experience
  if (typeof species.capture_rate === 'number') details.captureRate = species.capture_rate
  return details
}

const detailsCache = new Map<string, Promise<PokemonDetails>>()

/**
 * Loads details once per session. A failed load, or one with failed sections,
 * is not cached, so "Try again" requests it anew.
 */
export function fetchPokemonDetails(url: string): Promise<PokemonDetails> {
  let cached = detailsCache.get(url)
  if (!cached) {
    const request = loadPokemonDetails(url).then(
      (details) => {
        if (details.failedSections.length && detailsCache.get(url) === request)
          detailsCache.delete(url)
        return details
      },
      (err: unknown) => {
        if (detailsCache.get(url) === request) detailsCache.delete(url)
        throw err
      },
    )
    cached = request
    detailsCache.set(url, cached)
  }
  return cached
}

/** Test helper: forget cached details. */
export function clearPokemonDetailsCache(): void {
  detailsCache.clear()
}
