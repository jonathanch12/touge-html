import { describe, expect, it } from "vitest";
import { isNameAllowed } from "@/lib/name-filter";

describe("offensive name filter", () => {
  it.each([
    "fuck",
    "FUCK",
    "Fuck U",
    "f uck",
    "fuuuck",
    "fck",
    "5h1t",
    "sh1t",
    "SHITE",
    "c u n t",
    "b1tch",
    "n1gg4",
    "Hitler",
    "kkk",
    "1488",
    "ass",
    "A S S",
    "aaasss",
    "4ss",
    "Nazi",
    "Rape",
    "r4pe",
    "spic",
    "Wanker",
    "pedo",
    "PAEDO",
  ])("blocks %j", (name) => {
    expect(isNameAllowed(name)).toBe(false);
  });

  // ordinary words that contain a blocked word, and the series' own names
  it.each([
    "Takumi",
    "Bunta",
    "Keisuk",
    "AE86",
    "R32",
    "FC3S",
    "Class",
    "Pass",
    "Bass",
    "Assist",
    "As",
    "Grape",
    "Drape",
    "Spicy",
    "Racoon",
    "Canal",
    "Title",
    "Petite",
    "Cumin",
    "Sussex",
    "Dickie",
    "Nazir",
    "Speedo",
    "Swanky",
    "Shift",
    "Jewel",
    "Homer",
    "Mr 88",
  ])("allows %j", (name) => {
    expect(isNameAllowed(name)).toBe(true);
  });
});
