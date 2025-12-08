import { useState } from "react";
import { nanoid } from "nanoid";

const ALPHABET_LIST = [
  "Alpha",
  "Bravo",
  "Charlie",
  "Delta",
  "Echo",
  "Foxtrot",
  "Golf",
  "Hotel",
  "India",
  "Juliett",
  "Kilo",
  "Lima",
  "Mike",
  "November",
  "Oscar",
  "Papa",
  "Quebec",
  "Romeo",
  "Sierra",
  "Tango",
  "Uniform",
  "Victor",
  "Whiskey",
  "Xray",
  "Yankee",
  "Zulu",
];

const STORAGE_KEY = "chatter-box-key";

const generateAlias = () => {
  const alias = ALPHABET_LIST[Math.floor(Math.random() * ALPHABET_LIST.length)];
  return `${alias}-${nanoid(5)}`.toLowerCase();
};

export function useAlias() {
  const [alias] = useState(() => {
    if (typeof window !== "undefined") {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) {
        return stored;
      }
      const generatedAlias = generateAlias();
      localStorage.setItem(STORAGE_KEY, generatedAlias);
      return generatedAlias;
    }
    return "";
  });

  return alias;
}
