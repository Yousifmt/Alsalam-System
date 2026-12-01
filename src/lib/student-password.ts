import "server-only";
import { randomInt } from "node:crypto";

/** Easy to read out loud and to type: no 0/O or 1/l confusion, e.g. "Blue-Tiger-4821". */
const WORDS_A = [
  "blue", "red", "green", "gold", "silver", "brave", "calm", "quick", "bright", "happy", "lucky", "smart", "sunny", "cool", "swift",
  "noble", "quiet", "proud", "kind", "clever", "mighty", "gentle", "fresh", "bold", "warm", "clear", "royal", "grand", "steady", "jolly",
  "shiny", "wise", "eager", "lively", "merry", "honest", "daring", "cosmic", "golden", "crystal", "rapid", "silent", "sturdy", "vivid",
  "amber", "coral", "ivory", "jade", "misty", "polar", "rustic", "solar", "urban", "velvet", "wild", "young", "zesty", "active",
  "breezy", "cheery", "dandy", "epic", "fancy", "humble",
];
const WORDS_B = [
  "tiger", "eagle", "falcon", "lion", "panda", "dolphin", "fox", "wolf", "hawk", "otter", "camel", "horse", "shark", "raven", "cobra",
  "bison", "koala", "lemur", "moose", "owl", "puma", "robin", "seal", "swan", "trout", "whale", "zebra", "badger", "beaver", "cheetah",
  "coyote", "gecko", "heron", "jaguar", "kiwi", "lynx", "magpie", "orca", "parrot", "quail", "rhino", "salmon", "turtle", "walrus",
  "comet", "river", "forest", "island", "desert", "canyon", "meadow", "harbor", "summit", "planet", "rocket", "anchor", "lantern",
  "compass", "marble", "ember", "breeze", "castle",
];

const cap = (w: string) => w[0].toUpperCase() + w.slice(1);

/** "Blue-Tiger-4821": two words and four digits (about 25 bits, plenty with Firebase's sign-in rate limits). */
export function generateStudentPassword(): string {
  const a = WORDS_A[randomInt(WORDS_A.length)];
  const b = WORDS_B[randomInt(WORDS_B.length)];
  const n = randomInt(1000, 10000);
  return `${cap(a)}-${cap(b)}-${n}`;
}
