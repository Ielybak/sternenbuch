// Validation d'e-mail partagée (navigateur + serveur) et correction des fautes de frappe courantes.
export const EMAIL_RE = /^[A-Za-z0-9._%+'-]+@(?:[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?\.)+[A-Za-z]{2,24}$/;
export const normEmail = (e: string) => e.trim().toLowerCase();
export const validEmail = (e: unknown): boolean => typeof e === "string" && e.length <= 120 && EMAIL_RE.test(e.trim());

const DOMAINS: Record<string, string> = {
  "gmial.com": "gmail.com", "gmai.com": "gmail.com", "gmail.de": "gmail.com", "gamil.com": "gmail.com", "gmal.com": "gmail.com", "gmail.co": "gmail.com", "googlemail.de": "googlemail.com",
  "gmx.d": "gmx.de", "gmx.ed": "gmx.de", "gmx.dee": "gmx.de", "gmx.met": "gmx.net", "gxm.de": "gmx.de",
  "web.d": "web.de", "web.ed": "web.de", "wbe.de": "web.de", "t-online.d": "t-online.de", "tonline.de": "t-online.de", "t-onlin.de": "t-online.de",
  "hotmial.com": "hotmail.com", "hotmail.co": "hotmail.com", "hotmal.de": "hotmail.de", "outlok.de": "outlook.de", "outlok.com": "outlook.com",
  "yahooo.de": "yahoo.de", "yaho.de": "yahoo.de", "icloud.co": "icloud.com", "iclod.com": "icloud.com", "freenet.d": "freenet.de",
};
const TLDS: Record<string, string> = { con: "com", cmo: "com", ocm: "com", comm: "com", dee: "de", ed: "de", dd: "de", frr: "fr", rf: "fr", nte: "net", ent: "net", chh: "ch", att: "at" };

/** Renvoie une adresse corrigée probable, ou null. */
export function emailSuggestion(raw: string): string | null {
  const e = normEmail(raw).replace(/^[<"'(\s]+|[>"')\s,;.]+$/g, "");
  const at = e.lastIndexOf("@");
  if (at < 1) return null;
  const user = e.slice(0, at), dom = e.slice(at + 1);
  let fixed = DOMAINS[dom] ?? dom;
  const parts = fixed.split(".");
  const tld = parts[parts.length - 1];
  if (TLDS[tld]) { parts[parts.length - 1] = TLDS[tld]; fixed = parts.join("."); }
  const out = `${user}@${fixed}`;
  return out !== normEmail(raw) && validEmail(out) ? out : null;
}
