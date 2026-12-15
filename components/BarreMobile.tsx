"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, MessageSquare, Plus, Search, User, type TypeIcone } from "@/components/icones";
import { useAuth } from "@/lib/auth";
import { conversationsDe, nonLus } from "@/lib/messagerie";
import { useStocke } from "@/lib/stockage";
import { useLangue } from "@/lib/i18n/client";

/* ── Barre d'onglets en bas de l'écran (téléphone et tablette) ──
   Comme les applications mobiles : les 4 pages les plus utilisées à portée du pouce, et un gros bouton « + »
   au centre pour publier. Le menu ☰ en haut garde toutes les autres rubriques. Masquée dans l'administration. */

type Onglet = { href: string; label: string; icone: TypeIcone; actif: (chemin: string) => boolean; badge?: number };

export default function BarreMobile() {
  const chemin = usePathname() ?? "/";
  const { user } = useAuth();
  const { t } = useLangue();
  const messagesNonLus = useStocke(() => (user ? conversationsDe(user).reduce((s, c) => s + nonLus(c, user.email), 0) : 0), 0, [user?.email, user?.role]);

  if (chemin.startsWith("/admin")) return null;

  const gauche: Onglet[] = [
    { href: "/", label: t("Accueil"), icone: Home, actif: (c) => c === "/" },
    { href: "/annonces", label: t("Annonces"), icone: Search, actif: (c) => c.startsWith("/annonces") || c === "/carte" },
  ];
  const droite: Onglet[] = [
    { href: "/messages", label: t("Messages"), icone: MessageSquare, actif: (c) => c.startsWith("/messages"), badge: messagesNonLus },
    {
      href: user ? "/tableau-de-bord" : "/connexion",
      label: user ? t("Mon espace") : t("Connexion"),
      icone: User,
      actif: (c) => ["/tableau-de-bord", "/profil", "/mes-annonces", "/favoris", "/connexion", "/inscription"].some((p) => c.startsWith(p)),
    },
  ];
  const publierActif = chemin.startsWith("/publier");

  const onglet = (o: Onglet) => {
    const actif = o.actif(chemin);
    const Icone = o.icone;
    return (
      <Link
        key={o.label}
        href={o.href}
        aria-current={actif ? "page" : undefined}
        className={`flex-1 flex flex-col items-center justify-center gap-0.5 pt-2 pb-1 text-[11px] font-medium ${actif ? "text-navy-dark" : "text-gray-500"}`}
      >
        <span className={`relative flex items-center justify-center h-8 w-14 rounded-full transition-colors ${actif ? "bg-gold/20" : ""}`}>
          <Icone size={22} className={actif ? "text-gold-dark" : ""} />
          {!!o.badge && (
            <span className="absolute -top-0.5 right-2 min-w-4 h-4 px-1 bg-red-600 text-white text-[10px] font-bold rounded-full flex items-center justify-center">
              {o.badge > 99 ? "99+" : o.badge}
            </span>
          )}
        </span>
        {o.label}
      </Link>
    );
  };

  return (
    <>
      {/* Réserve la hauteur de la barre pour que le bas des pages (pied de page, boutons) ne passe pas dessous. */}
      <div aria-hidden className="lg:hidden h-[calc(4rem+env(safe-area-inset-bottom))] bg-navy-dark print:hidden" />
      <nav
        aria-label={t("Navigation principale")}
        className="lg:hidden fixed inset-x-0 bottom-0 z-[60] bg-white border-t border-gray-200 shadow-[0_-4px_16px_rgba(27,42,74,0.08)] pb-[env(safe-area-inset-bottom)] print:hidden"
      >
        <div className="flex items-stretch h-16 max-w-lg mx-auto">
          {gauche.map(onglet)}
          <div className="flex-1 flex flex-col items-center justify-end pb-1">
            <Link
              href="/publier"
              aria-label={t("Publier une annonce")}
              aria-current={publierActif ? "page" : undefined}
              className="-mt-7 mb-0.5 w-14 h-14 rounded-full bg-gold text-navy-dark shadow-flottant ring-4 ring-white flex items-center justify-center active:scale-95 transition-transform"
            >
              <Plus size={28} />
            </Link>
            <span className={`text-[11px] font-medium ${publierActif ? "text-navy-dark" : "text-gray-500"}`}>{t("Publier")}</span>
          </div>
          {droite.map(onglet)}
        </div>
      </nav>
    </>
  );
}
