import { randomInt } from 'crypto';

// Easy to read aloud or send by SMS: no 0/O, 1/l/I look-alikes.
const ALPHABET = 'abcdefghjkmnpqrstuvwxyz23456789';

export function generateTempPassword(length = 8): string {
  let out = '';
  for (let i = 0; i < length; i++) {
    out += ALPHABET[randomInt(ALPHABET.length)];
  }
  return out;
}
