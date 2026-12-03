// A small seeded random generator, so a race with a fixed seed always plays
// the same way: the same start shuffle, the same AI wobble, the same dust.
export function createRacingRandom(seed) {
  let state = (seed >>> 0) || 1;
  return {
    /** Next pseudo-random number in [0, 1). */
    next() {
      state ^= state << 13;
      state ^= state >>> 17;
      state ^= state << 5;
      state >>>= 0;
      return state / 4294967296;
    },
    /** Next pseudo-random number in [min, max). */
    range(min, max) {
      return min + (max - min) * this.next();
    },
    /** Pick one entry of an array, at random. */
    pick(list) {
      return list[Math.floor(this.next() * list.length)];
    },
  };
}
