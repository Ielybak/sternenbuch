"use client";
// État du quiz conservé dans le navigateur (repris si la cliente revient depuis un e-mail).
import type { ConcernKey } from "./content";
import type { Preview } from "./astro";

export interface Place { name: string; country: string; admin1?: string; lat: number; lon: number; }
export interface QuizState {
  sign?: string;
  date?: string;          // AAAA-MM-JJ
  time?: string | null;   // HH:MM, null = inconnue
  place?: Place;
  preview?: Preview;
  concern?: ConcernKey;
  relation?: "paar" | "single" | "getrennt" | "kompliziert";
  timeLater?: boolean;   // « je cherche l'heure » : relance par e-mail
  firstName?: string;
  anrede?: "w" | "m" | "n"; // comment Lena s'adresse à la personne
  email?: string;
  newsletter?: boolean;
  leadId?: string;
  partner?: { firstName: string; date: string; time: string | null; place?: Place };
  utm?: Record<string, string>;
  code?: string;          // code test (?code=…), vérifié côté serveur
}

const KEY = "sternenbuch.quiz.v1";

export function loadQuiz(): QuizState {
  try { return JSON.parse(localStorage.getItem(KEY) || "{}"); } catch { return {}; }
}
export function saveQuiz(s: QuizState) {
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* navigation privée */ }
}
