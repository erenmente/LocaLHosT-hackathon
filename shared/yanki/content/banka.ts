import { seededRandom } from "../protocol";
import { kazanimBul } from "../seed/kazanimlar";
import type { Question } from "../seed/types";
import { FEN_ITEMS } from "./fen";
import { TURKCE_ITEMS } from "./turkce";
import type { BankItem, BankSubject } from "./types";

/** Seçenek sırası her cihazda aynı olsun diye soru kimliğinden türetilen sabit karıştırma. */
function hashId(id: string): number {
  let h = 2166136261;
  for (const c of id) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return h >>> 0;
}

function toQuestion(item: BankItem, subject: BankSubject): Question {
  const rand = seededRandom(hashId(item.id));
  const choices = [item.answer, ...item.wrong.map((w) => w.text)];
  for (let i = choices.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [choices[i], choices[j]] = [choices[j], choices[i]];
  }
  return {
    id: item.id,
    subject,
    skill: item.skill,
    text: item.text,
    choices,
    answer: item.answer,
    choiceHints: Object.fromEntries(item.wrong.map((w) => [w.text, w.hint])),
  };
}

/** Türkçe ve fen soru bankası (görev M7). Kazanım kodları content/kazanimlar.ts ile aynıdır. */
export const QUESTION_BANK: Record<"turkce" | "fen", Question[]> = {
  turkce: TURKCE_ITEMS.map((i) => toQuestion(i, "turkce")),
  fen: FEN_ITEMS.map((i) => toQuestion(i, "fen")),
};

/** Banka tutarlılık kontrolü: hata listesi döner, boşsa sorun yok. */
export function validateBank(): string[] {
  const errors: string[] = [];
  const ids = new Set<string>();
  // Kazanım numarası ham maddelerde duruyor; kod ve ders tabloyla çapraz kontrol edilir
  const skillNos = new Map([...TURKCE_ITEMS, ...FEN_ITEMS].map((i) => [i.id, i.skillNo]));
  for (const q of [...QUESTION_BANK.turkce, ...QUESTION_BANK.fen]) {
    if (ids.has(q.id)) errors.push(`Yinelenen id: ${q.id}`);
    ids.add(q.id);
    const k = kazanimBul(skillNos.get(q.id) ?? -1);
    if (!k) errors.push(`${q.id}: kazanım numarası tabloda yok`);
    else if (k.kod !== q.skill || k.ders !== q.subject) errors.push(`${q.id}: kod ${q.skill}, tabloda no ${k.no} için ${k.kod} (${k.ders})`);
    if (new Set(q.choices).size !== 4 || !q.choices!.includes(q.answer)) errors.push(`${q.id}: seçenekler hatalı`);
    for (const c of q.choices!) if (c !== q.answer && !q.choiceHints?.[c]) errors.push(`${q.id}: "${c}" için ipucu yok`);
  }
  return errors;
}
