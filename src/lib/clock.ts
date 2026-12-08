/** Wall-clock read kept out of page modules so render stays referentially pure. */
export function currentTime() {
  return Date.now();
}
