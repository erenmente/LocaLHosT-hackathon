import type { Ders } from "../seed/kazanimlar";

export type TopicText = {
  no: number;
  title: string;
  paragraphs: readonly string[];
};

export type Topic = Readonly<TopicText & {
  subject: Ders;
  unit: string;
  skill: string;
  grade: number;
}>;
