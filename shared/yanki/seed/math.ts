import { MATH_SKILLS } from "../content/kazanimlar";
import type { MathOp, Question } from "./types";

export const OP_SIGN: Record<MathOp, string> = { top: "+", cik: "−", carp: "×", bol: "÷" };

type Rng = () => number;

const int = (rng: Rng, min: number, max: number) => min + Math.floor(rng() * (max - min + 1));

/** Rakamlar, birler basamağı başta: 352 → [2, 5, 3] */
export const digitsOf = (n: number) => String(n).split("").reverse().map(Number);

export function compute(op: MathOp, a: number, b: number): number {
  if (op === "top") return a + b;
  if (op === "cik") return a - b;
  if (op === "carp") return a * b;
  return a / b;
}

export function mathQuestion(op: MathOp, a: number, b: number): Question {
  return {
    id: `mat-${op}-${a}-${b}`,
    subject: "mat",
    skill: MATH_SKILLS[op].code,
    text: `${a} ${OP_SIGN[op]} ${b} = ?`,
    answer: String(compute(op, a, b)),
    math: { op, a, b },
  };
}

/** Zorluğa göre sayı aralığı: 0 → 50'ye kadar (alt sınıflar), 1 → iki, 2 → iki ya da üç, 3 → dört basamak */
function range(rng: Rng, level: number): [number, number] {
  if (level === 0) return [10, 49];
  if (level >= 3) return [1000, 9999];
  if (level === 2 && rng() < 0.5) return [100, 999];
  return [10, 99];
}

function addition(rng: Rng, level: number): [number, number] {
  const [min, max] = range(rng, level);
  // Kolay planda her üç sorudan biri eldesiz olabilir, diğerlerinde birlerde elde var
  const needCarry = level > 1 || rng() < 0.7;
  for (;;) {
    const a = int(rng, min, max);
    const b = int(rng, min, max);
    if (a + b <= max && (!needCarry || (a % 10) + (b % 10) >= 10)) return [a, b];
  }
}

function subtraction(rng: Rng, level: number): [number, number] {
  const [min, max] = range(rng, level);
  const needBorrow = level > 1 || rng() < 0.7;
  for (;;) {
    const a = int(rng, min, max);
    const b = int(rng, min, max);
    // Sıfırdan onluk bozma ayrı bir zorluk, şimdilik sorulmuyor
    if (digitsOf(a).slice(1).includes(0)) continue;
    if (a - b >= 2 && (!needBorrow || a % 10 < b % 10)) return [a, b];
  }
}

function multiplication(rng: Rng, level: number): [number, number] {
  if (level === 0) return [int(rng, 2, 5), int(rng, 2, 9)];
  if (level === 1) return [int(rng, 2, 9), int(rng, 2, 9)];
  if (level === 2) return rng() < 0.5 ? [int(rng, 3, 9), int(rng, 3, 9)] : [int(rng, 12, 99), int(rng, 2, 9)];
  return rng() < 0.5 ? [int(rng, 101, 999), int(rng, 2, 9)] : [int(rng, 11, 99), int(rng, 11, 99)];
}

/** Her zaman kalansız bölme */
function division(rng: Rng, level: number): [number, number] {
  const b = int(rng, 2, level === 0 ? 5 : 9);
  if (level <= 1) return [b * int(rng, 2, 9), b];
  const [min, max] = level === 2 ? [10, 99] : [100, 999];
  return [b * int(rng, Math.max(2, Math.ceil(min / b)), Math.floor(max / b)), b];
}

const GENERATORS = { top: addition, cik: subtraction, carp: multiplication, bol: division };

/** `seen` içindeki işlemleri tekrar sormaz; 7 × 8 ile 8 × 7 aynı sayılır. */
export function generateMath(rng: Rng, op: MathOp, level: number, seen: Set<string>): Question {
  for (let attempt = 0; ; attempt++) {
    const [a, b] = GENERATORS[op](rng, level);
    const pair = op === "top" || op === "carp" ? [Math.min(a, b), Math.max(a, b)] : [a, b];
    const key = `${op}-${pair.join("-")}`;
    if (seen.has(key) && attempt < 500) continue;
    seen.add(key);
    return mathQuestion(op, a, b);
  }
}
