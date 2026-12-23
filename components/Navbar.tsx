"use client";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import {
  BadgeCheck,
  BarChart3,
  Bell,
  BookOpen,
  Briefcase,
  Building,
  Building2,
  Calculator,
  ChevronDown,
  CircleHelp,
  Globe2,
  Home,
  Landmark,
  LayoutGrid,
  LogOut,
  TriangleAlert,
  Mail,
  Map,
  MapPinned,
  Menu,
  MessageSquare,
  PlusCircle,
  Scale,
  Tag,
  Trees,
  User,
  Wallet,
  X,
  type TypeIcone,
} from "@/components/icones";
import { Role, useAuth } from "@/lib/auth";
import { useNotifications } from "@/lib/notifications";
import { useParametres } from "@/lib/parametres";
import { conversationsDe, nonLus } from "@/lib/messagerie";
import { useStocke } from "@/lib/stockage";
import ThemeToggle from "@/components/ThemeToggle";
import { sectionsAdminOuvertes, useMatrice } from "@/lib/permissions";
import type { Flags } from "@/lib/parametres";
import Pastille, { type CouleurPastille } from "@/components/Pastille";
import ChoixLangue from "@/components/ChoixLangue";
import { useLangue } from "@/lib/i18n/client";
import Avatar from "@/components/Avatar";
import { ouvrirDeclarationIncident } from "@/components/DeclarerIncident";
import { tx } from "@/lib/i18n";

const LIENS_COMPTE: { href: string; label: string; roles?: Role[]; flag?: "cadastre" | "comparateur" }[] = [
  { href: "/tableau-de-bord", label: tx("Tableau de bord") },
  { href: "/profil", label: tx("Mon profil") },
  { href: "/messages", label: tx("Messagerie") },
  { href: "/favoris", label: tx("Mes favoris") },
  { href: "/calendrier", label: tx("Calendrier") },
  { href: "/verification-tf", label: tx("Suivi des TF"), flag: "cadastre" },
  { href: "/comparer", label: tx("Comparateur"), flag: "comparateur" },
];

type Entree = { href: string; label: string; desc: string; icone: TypeIcone; flag?: keyof Flags };
type Rubrique = { id: string; label: string; couleur: CouleurPastille; entrees: Entree[] };

// Le menu suit ce que la personne vient faire : acheter, vendre, financer, se faire aider, s'informer.
const RUBRIQUES: Rubrique[] = [
  {
    id: "acheter",
    label: tx("Acheter"),
    couleur: "navy",
    entrees: [
      { href: "/annonces", label: tx("Toutes les annonces"), desc: tx("Recherche avec filtres"), icone: LayoutGrid },
      { href: "/annonces?type=terrain", label: tx("Terrains"), desc: tx("Parcelles et terrains agricoles"), icone: Trees },
      { href: "/annonces?type=villa", label: tx("Villas"), desc: tx("Maisons individuelles"), icone: Home },
      { href: "/annonces?type=appartement", label: tx("Appartements"), desc: tx("En immeuble ou résidence"), icone: Building },
      { href: "/annonces?type=bureau", label: tx("Bureaux"), desc: tx("Locaux professionnels"), icone: Briefcase },
      { href: "/neuf", label: tx("Programmes neufs"), desc: tx("Sur plan et en construction"), icone: Building2 },
      { href: "/carte", label: tx("Recherche sur la carte"), desc: tx("Les biens autour de vous"), icone: Map, flag: "carte" },
      { href: "/quartiers", label: tx("Guide des quartiers"), desc: tx("Prix au m² par quartier"), icone: MapPinned },
      { href: "/comparer", label: tx("Comparateur"), desc: tx("Jusqu'à trois biens côte à côte"), icone: Scale, flag: "comparateur" },
    ],
  },
  {
    id: "louer",
    label: tx("Louer"),
    couleur: "bleu",
    entrees: [
      { href: "/annonces?transaction=location", label: tx("Toutes les locations"), desc: tx("Loyers mensuels, meublé ou vide"), icone: LayoutGrid },
      {
        href: "/annonces?transaction=location&type=appartement",
        label: tx("Appartements à louer"),
        desc: tx("Studios et grands appartements"),
        icone: Building,
      },
      { href: "/annonces?transaction=location&type=villa", label: tx("Villas à louer"), desc: tx("Maisons avec jardin ou piscine"), icone: Home },
      { href: "/annonces?transaction=location&type=bureau", label: tx("Bureaux à louer"), desc: tx("Locaux professionnels"), icone: Briefcase },
    ],
  },
  {
    id: "vendre",
    label: tx("Vendre"),
    couleur: "or",
    entrees: [
      { href: "/publier", label: tx("Publier une annonce"), desc: tx("À vendre ou à louer"), icone: PlusCircle },
      { href: "/estimer", label: tx("Estimer mon bien"), desc: tx("Sa valeur en quelques secondes"), icone: Calculator },
      { href: "/tarifs", label: tx("Tarifs et abonnements"), desc: tx("Plans vendeur"), icone: Tag },
    ],
  },
  {
    id: "financer",
    label: tx("Financer"),
    couleur: "vert",
    entrees: [
      { href: "/budget", label: tx("Calculer mon budget"), desc: tx("Le prix maximum à viser"), icone: Wallet, flag: "simulateursCredit" },
      { href: "/financement", label: tx("Comparer les crédits"), desc: tx("Mensualités de plusieurs banques"), icone: Landmark, flag: "simulateursCredit" },
      { href: "/frais", label: tx("Simulateur de frais"), desc: tx("Notaire, droits et crédit"), icone: Calculator, flag: "fraisAchat" },
    ],
  },
  {
    id: "services",
    label: tx("Services"),
    couleur: "rouge",
    entrees: [
      { href: "/services", label: tx("Services à la carte"), desc: tx("Rapport de titre, visite, photos"), icone: BadgeCheck, flag: "servicesCarte" },
      { href: "/notaires", label: tx("Notaires partenaires"), desc: tx("Annuaire et prise de rendez-vous"), icone: Building2 },
      { href: "/diaspora", label: tx("Espace diaspora"), desc: tx("Acheter depuis l'étranger"), icone: Globe2 },
    ],
  },
  {
    id: "ressources",
    label: tx("Ressources"),
    couleur: "gris",
    entrees: [
      { href: "/statistiques", label: tx("Marché immobilier"), desc: tx("Prix et tendances"), icone: BarChart3 },
      { href: "/guides", label: tx("Guide d'achat"), desc: tx("Les étapes, pas à pas"), icone: BookOpen },
      { href: "/faq", label: tx("Questions fréquentes"), desc: tx("Les réponses aux doutes courants"), icone: CircleHelp },
      { href: "/contact", label: tx("Contact"), desc: tx("Écrire à l'équipe"), icone: Mail },
    ],
  },
];

const cheminDe = (href: string) => href.split("?")[0];

export default function Navbar() {
  const chemin = usePathname();
  const [open, setOpen] = useState(false);
  const [rubriqueOuverte, setRubriqueOuverte] = useState<string | null>(null);
  const [rubriqueMobile, setRubriqueMobile] = useState<string | null>(null);
  const [menuCompte, setMenuCompte] = useState(false);
  const barre = useRef<HTMLElement>(null);
  const { user, logout } = useAuth();
  const { t } = useLangue();
  const { flags } = useParametres();
  const notifs = useNotifications(user);
  const nonLuesNotifs = notifs.filter((n) => !n.lue).length;
  const messagesNonLus = useStocke(() => (user ? conversationsDe(user).reduce((s, c) => s + nonLus(c, user.email), 0) : 0), 0, [user?.email, user?.role]);

  const rubriques = RUBRIQUES.map((r) => ({ ...r, entrees: r.entrees.filter((e) => !e.flag || flags[e.flag]) })).filter((r) => r.entrees.length > 0);
  // L'administration s'ouvre à tout rôle habilité sur au moins une de ses sections.
  const sectionsAdmin = sectionsAdminOuvertes(useMatrice(), user?.role);
  const liensCompte = [
    ...LIENS_COMPTE.filter((l) => (!l.roles || (user && l.roles.includes(user.role))) && (!l.flag || flags[l.flag])),
    ...(sectionsAdmin.length > 0 ? [{ href: sectionsAdmin[0], label: tx("Administration") }] : []),
  ];

  function toutFermer() {
    setRubriqueOuverte(null);
    setMenuCompte(false);
    setOpen(false);
  }

  // Changement de page : les menus se referment.
  useEffect(toutFermer, [chemin]);

  // Clic en dehors ou touche Échap : les menus se referment.
  useEffect(() => {
    if (!rubriqueOuverte && !menuCompte) return;
    const dehors = (e: MouseEvent) => {
      if (!barre.current?.contains(e.target as Node)) {
        setRubriqueOuverte(null);
        setMenuCompte(false);
      }
    };
    const echap = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setRubriqueOuverte(null);
        setMenuCompte(false);
      }
    };
    document.addEventListener("mousedown", dehors);
    document.addEventListener("keydown", echap);
    return () => {
      document.removeEventListener("mousedown", dehors);
      document.removeEventListener("keydown", echap);
    };
  }, [rubriqueOuverte, menuCompte]);

  // Menu mobile ouvert : la page derrière ne défile plus.
  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  return (
    <header
      ref={barre}
      // Application installée sur iPhone : l'en-tête passe sous la barre d'état (heure, batterie) sans la recouvrir.
      className="sticky top-0 z-[60] bg-navy-dark/90 backdrop-blur-md border-b border-white/[0.08] print:hidden pt-[env(safe-area-inset-top)]"
    >
      <div className="max-w-7xl mx-auto px-4 h-16 flex items-center justify-between gap-3">
        {/* Logo */}
        <Link href="/" className="flex items-center gap-2.5 shrink-0">
          <Image
            src="/logo.png"
            alt=""
            width={40}
            height={40}
            priority
            className="w-10 h-10 rounded-xl ring-1 ring-white/15 shadow-[0_4px_12px_-4px_rgba(240,165,0,0.6)]"
          />
          <span className="font-display text-white font-extrabold text-xl tracking-tight">
            KEUR<span className="text-gold">GUI</span>
          </span>
        </Link>

        {/* Navigation ordinateur : rubriques avec sous-menus */}
        <nav className="hidden lg:flex items-center gap-0.5 text-sm font-medium text-white/75" aria-label="Navigation principale">
          {rubriques.map((r) => {
            const ouverte = rubriqueOuverte === r.id;
            const active = r.entrees.some((e) => cheminDe(e.href) === chemin);
            return (
              <div key={r.id} className="relative" onMouseEnter={() => setRubriqueOuverte(r.id)} onMouseLeave={() => setRubriqueOuverte(null)}>
                <button
                  type="button"
                  aria-expanded={ouverte}
                  aria-haspopup="true"
                  onClick={() => setRubriqueOuverte(ouverte ? null : r.id)}
                  className={`flex items-center gap-1 px-3 py-1.5 rounded-lg border transition-colors ${ouverte || active ? "bg-white/[0.08] border-white/10 text-white" : "border-transparent hover:text-white hover:bg-white/5"}`}
                >
                  {t(r.label)}
                  <ChevronDown size={14} className={`transition-transform ${ouverte ? "rotate-180" : ""}`} />
                </button>
                {ouverte && (
                  // Le pt-3 garde la souris « dans » le menu entre le bouton et le panneau.
                  <div className={`absolute top-full pt-3 z-50 ${r.entrees.length > 4 ? "left-0" : "left-1/2 -translate-x-1/2"}`}>
                    <div
                      className={`bg-white rounded-2xl border border-gray-100 shadow-[0_24px_48px_-16px_rgba(0,0,0,0.6)] p-2 grid gap-0.5 animate-[apparition_0.15s_ease-out] ${r.entrees.length > 4 ? "grid-cols-2 w-[34rem]" : "w-72"}`}
                    >
                      {r.entrees.map((e) => (
                        <Link
                          key={e.href}
                          href={e.href}
                          onClick={() => setRubriqueOuverte(null)}
                          className="flex items-center gap-3 rounded-xl px-3 py-2.5 hover:bg-gray-50 group"
                        >
                          <Pastille icone={e.icone} couleur={r.couleur} taille={38} className="transition-transform group-hover:scale-110" />
                          <span className="min-w-0">
                            <span className="block text-sm font-semibold text-gray-900">{t(e.label)}</span>
                            <span className="block text-xs font-normal text-gray-500">{t(e.desc)}</span>
                          </span>
                        </Link>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </nav>

        {/* Actions */}
        <div className="hidden lg:flex items-center gap-1 shrink-0">
          <ChoixLangue />
          <ThemeToggle className="text-white/70 hover:text-white p-2" />
          {user && (
            <Link href="/messages" aria-label={t("Messagerie, {n} non lus", { n: messagesNonLus })} className="relative text-white/70 hover:text-white p-2">
              <MessageSquare size={20} />
              {messagesNonLus > 0 && (
                <span className="absolute top-0 right-0 min-w-4 h-4 px-1 bg-gold text-navy-dark text-[10px] font-bold rounded-full flex items-center justify-center">
                  {messagesNonLus}
                </span>
              )}
            </Link>
          )}
          <Link
            href={user ? "/notifications" : "/connexion"}
            aria-label={t("Notifications, {n} non lues", { n: nonLuesNotifs })}
            className="relative text-white/70 hover:text-white p-2"
          >
            <Bell size={20} />
            {nonLuesNotifs > 0 && (
              <span className="absolute top-0 right-0 min-w-4 h-4 px-1 bg-gold text-navy-dark text-[10px] font-bold rounded-full flex items-center justify-center">
                {nonLuesNotifs}
              </span>
            )}
          </Link>
          {user ? (
            <div className="relative">
              <button
                aria-expanded={menuCompte}
                aria-haspopup="true"
                onClick={() => {
                  setRubriqueOuverte(null);
                  setMenuCompte((o) => !o);
                }}
                className="flex items-center gap-2 text-white/80 hover:text-white p-1 pe-2 rounded-full hover:bg-white/10"
              >
                <Avatar nom={user.nom} photo={user.photo} className="w-7 h-7 text-xs" />
                <span className="text-sm max-w-[7rem] truncate hidden xl:block">{user.nom}</span>
                <ChevronDown size={14} className={`transition-transform ${menuCompte ? "rotate-180" : ""}`} />
              </button>
              {menuCompte && (
                <div className="absolute end-0 mt-2 w-56 bg-white rounded-2xl shadow-[0_20px_40px_-16px_rgba(0,0,0,0.35)] border border-gray-100 py-1.5 text-sm text-gray-700 z-50 overflow-hidden animate-[apparition_0.15s_ease-out]">
                  <div className="px-4 py-2 border-b border-gray-100">
                    <div className="font-semibold text-gray-900 truncate">{user.nom}</div>
                    <div className="text-xs text-gray-400 truncate">{user.email}</div>
                  </div>
                  {liensCompte.map((l) => (
                    <Link key={l.href} href={l.href} onClick={() => setMenuCompte(false)} className="block px-4 py-2 hover:bg-gray-50">
                      {t(l.label)}
                    </Link>
                  ))}
                  <button
                    onClick={() => {
                      setMenuCompte(false);
                      ouvrirDeclarationIncident();
                    }}
                    className="w-full flex items-center gap-2 text-start px-4 py-2 hover:bg-gray-50 border-t border-gray-100"
                  >
                    <TriangleAlert size={14} /> {t("Signaler un problème")}
                  </button>
                  <button
                    onClick={() => {
                      logout();
                      setMenuCompte(false);
                    }}
                    className="w-full flex items-center gap-2 text-start px-4 py-2 hover:bg-gray-50 border-t border-gray-100"
                  >
                    <LogOut size={14} /> {t("Déconnexion")}
                  </button>
                </div>
              )}
            </div>
          ) : (
            <Link
              href="/connexion"
              className="flex items-center gap-1.5 text-sm font-medium text-white/80 hover:text-white px-3 py-1.5 rounded-full hover:bg-white/10"
            >
              <User size={18} /> {t("Connexion")}
            </Link>
          )}
          <Link href="/publier" className="btn-primary text-sm py-2 px-4 ms-1 whitespace-nowrap">
            <span className="xl:hidden">{t("Publier")}</span>
            <span className="hidden xl:inline">{t("Publier une annonce")}</span>
          </Link>
        </div>

        {/* Raccourcis et bouton du menu, mobile et tablette */}
        <div className="lg:hidden flex items-center gap-1">
          {user && (
            <Link href="/notifications" aria-label={t("Notifications, {n} non lues", { n: nonLuesNotifs })} className="relative text-white/80 p-2">
              <Bell size={22} />
              {nonLuesNotifs > 0 && (
                <span className="absolute top-0.5 right-0.5 min-w-4 h-4 px-1 bg-gold text-navy-dark text-[10px] font-bold rounded-full flex items-center justify-center">
                  {nonLuesNotifs}
                </span>
              )}
            </Link>
          )}
          <button className="text-white p-2" aria-label={open ? t("Fermer le menu") : t("Ouvrir le menu")} aria-expanded={open} onClick={() => setOpen(!open)}>
            {open ? <X size={26} /> : <Menu size={26} />}
          </button>
        </div>
      </div>

      {/* Menu mobile : rubriques en accordéon */}
      {open && (
        <div className="lg:hidden bg-navy-dark border-t border-white/10 px-4 pt-2 pb-24 text-white h-[calc(100dvh-4rem-env(safe-area-inset-top))] overflow-y-auto">
          {user && (
            <div className="flex items-center gap-3 py-3 border-b border-white/10">
              <Avatar nom={user.nom} photo={user.photo} className="w-10 h-10" />
              <span className="min-w-0">
                <span className="block font-semibold truncate">{user.nom}</span>
                <span className="block text-xs text-white/50 truncate">{user.email}</span>
              </span>
            </div>
          )}

          {rubriques.map((r) => {
            const ouverte = rubriqueMobile === r.id;
            return (
              <div key={r.id} className="border-b border-white/10">
                <button
                  type="button"
                  aria-expanded={ouverte}
                  onClick={() => setRubriqueMobile(ouverte ? null : r.id)}
                  className="w-full flex items-center justify-between py-3.5 font-semibold text-start"
                >
                  {t(r.label)}
                  <ChevronDown size={18} className={`text-white/60 transition-transform ${ouverte ? "rotate-180" : ""}`} />
                </button>
                {ouverte && (
                  <div className="flex flex-col pb-3">
                    {r.entrees.map((e) => (
                      <Link
                        key={e.href}
                        href={e.href}
                        onClick={() => setOpen(false)}
                        className="flex items-center gap-3 py-2.5 ps-1 text-white/85 hover:text-gold"
                      >
                        <Pastille icone={e.icone} couleur={r.couleur} taille={32} />
                        <span>{t(e.label)}</span>
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            );
          })}

          {user && (
            <div className="border-b border-white/10">
              <button
                type="button"
                aria-expanded={rubriqueMobile === "compte"}
                onClick={() => setRubriqueMobile(rubriqueMobile === "compte" ? null : "compte")}
                className="w-full flex items-center justify-between py-3.5 font-semibold text-start"
              >
                <span>
                  {t("Mon espace")}
                  {messagesNonLus > 0 && <span className="ms-2 bg-gold text-navy-dark text-xs font-bold rounded-full px-1.5 py-0.5">{messagesNonLus}</span>}
                </span>
                <ChevronDown size={18} className={`text-white/60 transition-transform ${rubriqueMobile === "compte" ? "rotate-180" : ""}`} />
              </button>
              {rubriqueMobile === "compte" && (
                <div className="flex flex-col pb-3">
                  {liensCompte.map((l) => (
                    <Link key={l.href} href={l.href} onClick={() => setOpen(false)} className="py-2.5 ps-1 text-white/85 hover:text-gold">
                      {t(l.label)}
                      {l.href === "/messages" && messagesNonLus > 0 && ` (${messagesNonLus})`}
                    </Link>
                  ))}
                </div>
              )}
            </div>
          )}

          <div className="flex flex-col gap-3 pt-4">
            <ChoixLangue mobile />
            <ThemeToggle avecLibelle className="flex items-center gap-3 py-1 text-white/85 hover:text-gold text-start" />
            <button
              onClick={() => {
                setOpen(false);
                ouvrirDeclarationIncident();
              }}
              className="flex items-center gap-3 py-1 text-white/85 hover:text-gold text-start"
            >
              <TriangleAlert size={20} /> {t("Signaler un problème")}
            </button>
            {user ? (
              <button
                onClick={() => {
                  logout();
                  setOpen(false);
                }}
                className="flex items-center gap-3 py-1 text-white/85 hover:text-gold text-start"
              >
                <LogOut size={20} /> {t("Déconnexion")}
              </button>
            ) : (
              <Link
                href="/connexion"
                onClick={() => setOpen(false)}
                className="border border-white/30 rounded-xl text-center font-semibold py-2.5 hover:bg-white/10"
              >
                {t("Connexion")}
              </Link>
            )}
            <Link href="/publier" className="btn-primary text-center" onClick={() => setOpen(false)}>
              {t("Publier une annonce")}
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
