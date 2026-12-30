// Extensible Game Registry — Drop in new games here so Hub, Archive, Stats & Router pick them up automatically

const games = new Map();

export function registerGame(descriptor) {
  if (!descriptor || !descriptor.id) {
    throw new Error('Game descriptor must include an id.');
  }
  games.set(descriptor.id, descriptor);
}

export function getGame(id) {
  return games.get(id) || null;
}

export function getAllGames() {
  return Array.from(games.values());
}
