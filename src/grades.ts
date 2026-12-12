import { gradeForUsGrade, type SystemId } from "@taleemsquare/curriculum";
import type { Country } from "./routing";

export const COUNTRIES: Array<{ id: Country; label: string; system: SystemId; spelling: "en-US" | "en-GB" }> = [
  { id: "US", label: "United States", system: "us", spelling: "en-US" },
  { id: "UK", label: "United Kingdom (England)", system: "england", spelling: "en-GB" },
  { id: "CA", label: "Canada", system: "canada", spelling: "en-US" },
  { id: "AU", label: "Australia", system: "australia", spelling: "en-GB" },
];

export const countryInfo = (c: Country) => COUNTRIES.find((x) => x.id === c) ?? COUNTRIES[0]!;

/** Label for a US grade number (K = 0) in the family's school system, e.g. Year 5 or Foundation. */
export function gradeLabel(usGrade: number, country: Country): string {
  const lvl = gradeForUsGrade(countryInfo(country).system, usGrade);
  return lvl?.label ?? (usGrade === 0 ? "Kindergarten" : `Grade ${usGrade}`);
}

export const GRADES = Array.from({ length: 13 }, (_, i) => i);

export const stageOf = (grade: number): string =>
  grade <= 2 ? "Early years" : grade <= 5 ? "Primary" : grade <= 8 ? "Middle" : "High school";
