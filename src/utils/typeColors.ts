/** Badge colour classes for types without an icon. */
export const typeClasses: Record<string, string> = {
  normal: 'bg-stone-400 text-white',
  fire: 'bg-orange-500 text-white',
  water: 'bg-blue-500 text-white',
  grass: 'bg-green-500 text-white',
  electric: 'bg-yellow-400 text-zinc-900',
  ice: 'bg-cyan-400 text-zinc-900',
  fighting: 'bg-red-700 text-white',
  poison: 'bg-purple-500 text-white',
  ground: 'bg-amber-600 text-white',
  flying: 'bg-sky-400 text-zinc-900',
  psychic: 'bg-pink-500 text-white',
  bug: 'bg-lime-500 text-zinc-900',
  rock: 'bg-yellow-700 text-white',
  ghost: 'bg-violet-700 text-white',
  dragon: 'bg-indigo-600 text-white',
  dark: 'bg-zinc-700 text-white',
  steel: 'bg-slate-400 text-zinc-900',
  fairy: 'bg-pink-300 text-zinc-900',
}

const fallbackClass = 'bg-zinc-200 text-zinc-800'

export function getTypeClass(typeName: string): string {
  return typeClasses[typeName] ?? fallbackClass
}
