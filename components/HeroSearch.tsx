"use client";
import { useLangue } from "@/lib/i18n/client";
import { useRouter } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { MapPin, Search } from "@/components/icones";
import ChampRecherche from "@/components/ChampRecherche";
import { tx } from "@/lib/i18n";

/* ── Barre de recherche de l'accueil, en segments ──
   Trois parties dans une pilule : « Où ? », « Type de bien », « Budget », puis le bouton Rechercher.
   La partie ouverte ressort en blanc sur la barre grisée (le fond blanc glisse d'une partie à l'autre)
   et son panneau s'ouvre dessous. Clic à l'extérieur ou Échap pour refermer.
   Sur téléphone, les parties s'empilent dans une carte et le panneau s'ouvre sous la partie choisie. */

type Partie = "lieu" | "type" | "budget";
type Transaction = "vente" | "location";

const TYPES = ["Tous types", "Terrain", "Villa", "Appartement", "Bureau"];
const LIEUX_POPULAIRES = [
  { lieu: "Dakar", detail: tx("Plateau, Almadies, Mermoz…") },
  { lieu: "Thiès", detail: tx("Ville et environs") },
  { lieu: "Saly", detail: tx("Petite-Côte, bord de mer") },
  { lieu: "Saint-Louis", detail: tx("Ville et environs") },
  { lieu: "Ziguinchor", detail: tx("Casamance") },
];
// Fourchettes en FCFA : prix total à l'achat, loyer mensuel à la location.
const BUDGETS: Record<Transaction, { libelle: string; min?: number; max?: number }[]> = {
  vente: [
    { libelle: tx("Moins de 25 M FCFA"), max: 25_000_000 },
    { libelle: tx("25 à 50 M FCFA"), min: 25_000_000, max: 50_000_000 },
    { libelle: tx("50 à 100 M FCFA"), min: 50_000_000, max: 100_000_000 },
    { libelle: tx("Plus de 100 M FCFA"), min: 100_000_000 },
  ],
  location: [
    { libelle: tx("Moins de 150 000 FCFA / mois"), max: 150_000 },
    { libelle: tx("150 000 à 300 000 FCFA / mois"), min: 150_000, max: 300_000 },
    { libelle: tx("300 000 à 600 000 FCFA / mois"), min: 300_000, max: 600_000 },
    { libelle: tx("Plus de 600 000 FCFA / mois"), min: 600_000 },
  ],
};

export default function HeroSearch() {
  const { t } = useLangue();
  const router = useRouter();
  const [q, setQ] = useState("");
  const [transaction, setTransaction] = useState<Transaction>("vente");
  const [type, setType] = useState("Tous types");
  const [budget, setBudget] = useState(-1);
  const [ouvert, setOuvert] = useState<Partie | null>(null);

  const racine = useRef<HTMLFormElement>(null);
  const champ = useRef<HTMLDivElement>(null);
  const parties = useRef<Record<Partie, HTMLDivElement | null>>({ lieu: null, type: null, budget: null });
  const [surligne, setSurligne] = useState<{ left: number; width: number } | null>(null);

  // Le fond blanc suit la partie ouverte (ordinateur uniquement).
  // Recalculé quand la barre change de taille (chargement des polices, arabe de droite à gauche, fenêtre).
  useLayoutEffect(() => {
    const el = ouvert ? parties.current[ouvert] : null;
    const mesurer = () => setSurligne(el ? { left: el.offsetLeft, width: el.offsetWidth } : null);
    mesurer();
    if (!el) return;
    const obs = new ResizeObserver(mesurer);
    Object.values(parties.current).forEach((p) => p && obs.observe(p));
    return () => obs.disconnect();
  }, [ouvert]);

  useEffect(() => {
    if (!ouvert) return;
    const dehors = (e: PointerEvent) => {
      if (!racine.current?.contains(e.target as Node)) setOuvert(null);
    };
    const echap = (e: KeyboardEvent) => e.key === "Escape" && setOuvert(null);
    document.addEventListener("pointerdown", dehors);
    document.addEventListener("keydown", echap);
    return () => {
      document.removeEventListener("pointerdown", dehors);
      document.removeEventListener("keydown", echap);
    };
  }, [ouvert]);

  function rechercher(e?: React.FormEvent, saisie = q) {
    e?.preventDefault();
    const params = new URLSearchParams();
    if (transaction === "location") params.set("transaction", "location");
    if (saisie.trim()) params.set("q", saisie.trim());
    if (type !== "Tous types") params.set("type", type.toLowerCase());
    const b = BUDGETS[transaction][budget];
    if (b?.min) params.set("prixMin", String(b.min));
    if (b?.max) params.set("prixMax", String(b.max));
    const query = params.toString();
    setOuvert(null);
    router.push(`/annonces${query ? `?${query}` : ""}`);
  }

  function ouvrirLieu() {
    setOuvert("lieu");
    champ.current?.querySelector("input")?.focus();
  }

  function changerTransaction(v: Transaction) {
    setTransaction(v);
    setBudget(-1); // les fourchettes ne sont pas les mêmes à l'achat et à la location
  }

  const resumeType = `${t(transaction === "vente" ? "Acheter" : "Louer")} · ${t(type)}`;
  const resumeBudget = budget >= 0 ? t(BUDGETS[transaction][budget].libelle) : t("Ajouter un budget");
  const grise = ouvert !== null;

  // Styles d'une partie selon qu'elle est ouverte, et selon que la barre est grisée ou non.
  const partie = (p: Partie) =>
    `relative z-10 flex-1 min-w-0 rounded-2xl sm:rounded-full px-5 py-3 sm:py-2.5 text-start cursor-pointer transition-colors duration-200 ${
      ouvert === p ? "bg-white shadow-md sm:bg-transparent sm:shadow-none" : grise ? "hover:bg-gray-200/70" : "hover:bg-gray-100"
    }`;
  const titre = "block text-xs font-semibold text-gray-900";
  const valeur = "block text-sm text-gray-500 truncate";
  // Petit trait entre deux parties, masqué à côté de la partie ouverte.
  const trait = (avant: Partie, apres: Partie) => (
    <span
      aria-hidden
      className={`hidden sm:block w-px h-8 self-center bg-gray-200 transition-opacity ${ouvert === avant || ouvert === apres ? "opacity-0" : ""}`}
    />
  );

  const panneau = "z-40 bg-white rounded-3xl shadow-flottant border border-gray-100 p-5 sm:absolute sm:top-full sm:mt-3 mt-2";

  return (
    <form ref={racine} onSubmit={rechercher} role="search" className="relative text-gray-900">
      <div
        className={`relative flex flex-col sm:flex-row sm:items-stretch gap-1 sm:gap-0 p-2 sm:p-1.5 rounded-3xl sm:rounded-full border border-white/40 transition-colors duration-200 shadow-[0_24px_48px_-20px_rgba(0,0,0,0.5)] ${
          grise ? "bg-gray-100" : "bg-white"
        }`}
      >
        {/* Fond blanc qui glisse sous la partie ouverte */}
        <span
          aria-hidden
          className="hidden sm:block absolute top-1.5 bottom-1.5 rounded-full bg-white shadow-lg transition-all duration-300 ease-out"
          style={surligne ? { left: surligne.left, width: surligne.width, opacity: 1 } : { left: 0, width: 0, opacity: 0 }}
        />

        {/* Où ? */}
        <div ref={(el) => void (parties.current.lieu = el)} className={partie("lieu")} onClick={ouvrirLieu} onFocusCapture={() => setOuvert("lieu")}>
          <span className={titre}>{t("Où ?")}</span>
          <div ref={champ}>
            <ChampRecherche
              valeur={q}
              onChange={(v) => {
                setQ(v);
                setOuvert("lieu");
              }}
              onChoisir={(lieu) => rechercher(undefined, lieu)}
              transaction={transaction}
              ariaLabel={t("Quartier, ville ou région")}
              placeholder={t("Quartier, ville…")}
              conteneur="w-full"
              className="w-full bg-transparent text-sm text-gray-900 outline-none placeholder-gray-500 !shadow-none p-0 [&::-webkit-search-cancel-button]:hidden"
            />
          </div>
        </div>
        {ouvert === "lieu" && q.trim().length < 2 && (
          <div className={`${panneau} sm:start-0 sm:w-[22rem]`}>
            <p className="text-xs font-semibold text-gray-500 mb-2">{t("Lieux populaires")}</p>
            <ul className="space-y-1">
              {LIEUX_POPULAIRES.map((l) => (
                <li key={l.lieu}>
                  <button
                    type="button"
                    onClick={() => {
                      setQ(l.lieu);
                      setOuvert("type");
                    }}
                    className="w-full flex items-center gap-3 rounded-xl px-2 py-2 hover:bg-gray-50 text-start"
                  >
                    <span className="w-10 h-10 rounded-xl bg-gold/15 text-gold-dark flex items-center justify-center shrink-0">
                      <MapPin size={18} />
                    </span>
                    <span className="min-w-0">
                      <span className="block text-sm font-medium">{l.lieu}</span>
                      <span className="block text-xs text-gray-500 truncate">{t(l.detail)}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}

        {trait("lieu", "type")}

        {/* Type de bien */}
        <div ref={(el) => void (parties.current.type = el)} className={partie("type")}>
          <button
            type="button"
            aria-expanded={ouvert === "type"}
            onClick={() => setOuvert(ouvert === "type" ? null : "type")}
            className="w-full text-start outline-none"
          >
            <span className={titre}>{t("Type de bien")}</span>
            <span className={valeur}>{resumeType}</span>
          </button>
        </div>
        {ouvert === "type" && (
          <div className={`${panneau} sm:start-0 sm:end-0`}>
            <div className="flex justify-center mb-4">
              <div className="inline-flex bg-gray-100 rounded-full p-1" role="radiogroup" aria-label={t("Acheter ou louer")}>
                {(["vente", "location"] as const).map((v) => (
                  <button
                    key={v}
                    type="button"
                    role="radio"
                    aria-checked={transaction === v}
                    onClick={() => changerTransaction(v)}
                    className={`px-6 py-1.5 rounded-full text-sm font-medium transition-all ${transaction === v ? "bg-white shadow text-gray-900" : "text-gray-500 hover:text-gray-800"}`}
                  >
                    {t(v === "vente" ? "Acheter" : "Louer")}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex flex-wrap justify-center gap-2" role="radiogroup" aria-label={t("Type de bien")}>
              {TYPES.map((ty) => (
                <button
                  key={ty}
                  type="button"
                  role="radio"
                  aria-checked={type === ty}
                  onClick={() => {
                    setType(ty);
                    setOuvert("budget");
                  }}
                  className={`px-4 py-2 rounded-full border text-sm transition-colors ${
                    type === ty ? "border-gray-900 bg-gray-900 text-white" : "border-gray-200 hover:border-gray-900"
                  }`}
                >
                  {t(ty)}
                </button>
              ))}
            </div>
          </div>
        )}

        {trait("type", "budget")}

        {/* Budget + bouton */}
        <div ref={(el) => void (parties.current.budget = el)} className={`${partie("budget")} sm:flex-[1.6] sm:flex sm:items-center sm:gap-2 sm:pe-1.5`}>
          <button
            type="button"
            aria-expanded={ouvert === "budget"}
            onClick={() => setOuvert(ouvert === "budget" ? null : "budget")}
            className="flex-1 min-w-0 w-full text-start outline-none"
          >
            <span className={titre}>{t("Budget")}</span>
            <span className={valeur}>{resumeBudget}</span>
          </button>
          <button
            type="submit"
            className={`hidden sm:inline-flex items-center gap-2 shrink-0 bg-gold hover:bg-gold-light text-navy-dark font-semibold rounded-full py-3 transition-all duration-300 ${ouvert ? "px-5" : "px-3.5"}`}
          >
            <Search size={18} />
            <span className={ouvert ? "" : "sr-only"}>{t("Rechercher")}</span>
          </button>
        </div>
        {ouvert === "budget" && (
          <div className={`${panneau} sm:end-0 sm:w-[22rem]`}>
            <p className="text-xs font-semibold text-gray-500 mb-2">{t(transaction === "vente" ? "Prix d'achat" : "Loyer mensuel")}</p>
            <ul className="divide-y divide-gray-100">
              {BUDGETS[transaction].map((b, i) => (
                <li key={b.libelle}>
                  <button
                    type="button"
                    aria-pressed={budget === i}
                    onClick={() => setBudget(budget === i ? -1 : i)}
                    className="w-full flex items-center justify-between py-3 text-sm text-start"
                  >
                    <span className={budget === i ? "font-semibold" : ""}>{t(b.libelle)}</span>
                    <span
                      aria-hidden
                      className={`w-5 h-5 rounded-full border-2 transition-colors ${budget === i ? "border-gray-900 bg-gray-900 shadow-[inset_0_0_0_3px_white]" : "border-gray-300"}`}
                    />
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Bouton sur téléphone : en bas de la carte */}
        <button
          type="submit"
          className="sm:hidden mt-1 inline-flex items-center justify-center gap-2 bg-gold hover:bg-gold-light text-navy-dark font-semibold rounded-2xl px-4 py-3"
        >
          <Search size={18} />
          {t("Rechercher")}
        </button>
      </div>
    </form>
  );
}
