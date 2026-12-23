import Link from "next/link";
import Image from "next/image";
import {
  Shield,
  FileCheck,
  TrendingUp,
  ArrowRight,
  CheckCircle,
  MapPin,
  Home,
  Wallet,
  Calculator,
  Landmark,
  BadgeCheck,
  Globe2,
  CheckCircle2,
  Clock,
  Circle,
  XCircle,
} from "@/components/icones";
import { BIENS, REGIONS } from "@/lib/mock-data";
import { ChiffresCles, NbAnnoncesRegion } from "@/components/ChiffresAccueil";
import PropertyCard from "@/components/PropertyCard";
import { listerAnnonces } from "@/lib/serveur/annonces";
import { log } from "@/lib/serveur/journal";
import HeroSearch from "@/components/HeroSearch";
import SectionPersonnalisee from "@/components/SectionPersonnalisee";
import { GrilleRevelee, HaloSouris, HalosCartes, MotTournant, Revelation } from "@/components/Dynamique";
import Pastille from "@/components/Pastille";
import VitrineAccueil from "@/components/VitrineAccueil";
import SiFonction from "@/components/SiFonction";
import { tServeur } from "@/lib/i18n/serveur";

// L'accueil lit les annonces en vedette dans la base à chaque visite.
export const dynamic = "force-dynamic";

export default async function HomePage() {
  const t = await tServeur();
  const biens = await listerAnnonces().catch((e) => {
    log.erreur("Accueil : base de données injoignable", e);
    return BIENS;
  });
  const featured = biens.filter((b) => b.is_featured).slice(0, 3);
  // Vitrine du haut : les annonces en vedette, complétées par les plus récentes, jusqu'à cinq. Point de départ tiré au hasard à chaque visite.
  const vitrine = [...biens.filter((b) => b.is_featured), ...biens.filter((b) => !b.is_featured)].filter((b) => b.photo).slice(0, 5);
  const depart = Math.floor(Math.random() * Math.max(vitrine.length, 1));

  return (
    <div>
      {/* ── HERO ── */}
      <section className="relative bg-navy-dark">
        {/* Décor : faisceaux de lumière orange courbes et halo, rognés au cadre du bandeau (le bandeau lui-même ne rogne pas,
            pour laisser déborder les panneaux de recherche). */}
        <div className="absolute inset-0 overflow-hidden pointer-events-none" aria-hidden>
          <div className="lueur lueur-1 right-[8%] top-[-12rem] w-[42rem] h-[42rem] bg-gold/25" />
          <div className="lueur lueur-2 -left-40 bottom-[-14rem] w-[30rem] h-[30rem] bg-gold/10" />
          <svg className="absolute inset-0 w-full h-full" viewBox="0 0 1440 760" preserveAspectRatio="xMidYMid slice" fill="none">
            <defs>
              <linearGradient id="faisceau" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0" stopColor="#FF6B1A" stopOpacity="0" />
                <stop offset="0.55" stopColor="#FF6B1A" stopOpacity="0.9" />
                <stop offset="1" stopColor="#FFB27A" stopOpacity="0.2" />
              </linearGradient>
            </defs>
            {Array.from({ length: 18 }, (_, i) => (
              <path
                key={i}
                d={`M ${700 + i * 16} -60 C ${860 + i * 10} ${200 + i * 10}, ${1180 - i * 6} ${300 + i * 16}, 1520 ${200 + i * 30}`}
                stroke="url(#faisceau)"
                strokeWidth={i % 5 === 0 ? 1.6 : 0.8}
                opacity={0.35 + (i % 4) * 0.15}
              />
            ))}
            {Array.from({ length: 10 }, (_, i) => (
              <path
                key={`b${i}`}
                d={`M 1500 ${520 + i * 14} C ${1260 - i * 8} ${470 + i * 10}, ${1060 + i * 6} ${640 + i * 8}, ${820 + i * 24} 800`}
                stroke="url(#faisceau)"
                strokeWidth={0.8}
                opacity={0.25 + (i % 3) * 0.12}
              />
            ))}
          </svg>
          <div className="absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-navy-dark to-transparent" />
        </div>
        <HaloSouris />

        <div className="relative max-w-7xl mx-auto px-4 pt-16 pb-36 md:pt-20 text-white grid lg:grid-cols-[1.1fr_0.9fr] gap-12 items-center">
          <div>
            <div className="entree verre inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-sm mb-6">
              <CheckCircle size={14} className="text-green-light" />
              <span>{t("Notaires partenaires · Dossiers suivis en ligne")}</span>
            </div>
            <h1
              className="entree text-4xl md:text-5xl xl:text-[3.6rem] font-bold mb-5 leading-[1.08] tracking-tight"
              style={{ "--d": "120ms" } as React.CSSProperties}
            >
              <span className="sr-only">{t("L'immobilier au Sénégal en toute confiance : terrains, villas, appartements et bureaux.")}</span>
              <span aria-hidden>
                {t("Votre")} <MotTournant mots={[t("villa"), t("terrain"), t("appartement"), t("maison"), t("bureau")]} />
                <br />
                <span className="text-balance">
                  {t("au Sénégal,")} <span className="text-white/90 whitespace-nowrap">{t("en toute confiance")}</span>
                </span>
              </span>
            </h1>
            <p className="entree text-white/75 text-lg mb-8 max-w-xl leading-relaxed" style={{ "--d": "240ms" } as React.CSSProperties}>
              {t("Achetez, vendez et louez des terrains, villas et appartements, accompagnés par nos notaires partenaires.")}
            </p>

            {/* Recherche : au premier plan pour que la liste de suggestions ne passe pas sous la suite de la page */}
            <div className="entree relative z-30 max-w-2xl" style={{ "--d": "360ms" } as React.CSSProperties}>
              <HeroSearch />
            </div>
            <div className="entree flex flex-wrap items-center gap-3 mt-6 text-sm max-w-2xl" style={{ "--d": "480ms" } as React.CSSProperties}>
              <Link href="/annonces" className="btn-primary text-sm">
                {t("Voir les annonces")}
              </Link>
              <Link href="/contact" className="btn-sombre text-sm">
                {t("Parler à un conseiller")}
              </Link>
              <Link href="/bienvenue" className="text-gold font-semibold hover:underline ms-auto">
                {t("Nouveau ? Commencer →")}
              </Link>
            </div>
          </div>

          {/* Visuel : un bien en vedette, avec ses garanties */}
          <VitrineAccueil biens={vitrine} depart={depart} />
        </div>
      </section>

      {/* Chiffres clés, à cheval sur le hero */}
      <div className="relative max-w-7xl mx-auto px-4 -mt-20">
        <div className="card grid grid-cols-2 md:grid-cols-4 divide-x divide-gray-100">
          <ChiffresCles />
        </div>
      </div>

      {/* ── POURQUOI KEUR GUI ── */}
      <section className="max-w-7xl mx-auto px-4 py-20">
        <Revelation>
          <p className="eyebrow block text-center mb-2">{t("Nos garanties")}</p>
          <h2 className="section-title mb-2 text-center">{t("Pourquoi choisir KEUR GUI ?")}</h2>
          <p className="text-gray-500 text-center mb-10">{t("Pour acheter et vendre plus sereinement au Sénégal")}</p>
        </Revelation>
        <GrilleRevelee className="grid md:grid-cols-3 gap-6">
          {[
            {
              icon: <Shield className="text-green-light" size={28} />,
              titre: t("Accompagnement notarial"),
              desc: t("Nos notaires partenaires vous accompagnent. Faites vérifier le Titre Foncier avant de vous engager."),
            },
            {
              icon: <FileCheck className="text-blue" size={28} />,
              titre: t("Dossier 100% numérique"),
              desc: t("Suivez la transaction en ligne : offre, compromis, rendez-vous chez le notaire."),
            },
            {
              icon: <TrendingUp className="text-gold" size={28} />,
              titre: t("Statistiques du marché"),
              desc: t("Accédez aux prix médians par quartier, tendances et comparatifs pour mieux décider."),
            },
          ].map((f) => (
            <div key={f.titre} className="card card-hover carte-halo group p-7 flex flex-col gap-3">
              <div className="icone-vivante w-14 h-14 rounded-2xl bg-gradient-to-br from-navy/10 to-blue/5 flex items-center justify-center">{f.icon}</div>
              <h3 className="font-bold text-gray-900 text-lg">{f.titre}</h3>
              <p className="text-gray-500 text-sm leading-relaxed">{f.desc}</p>
            </div>
          ))}
        </GrilleRevelee>
      </section>

      {/* ── ANNONCES EN VEDETTE ── */}
      <section className="max-w-7xl mx-auto px-4 pb-20">
        <div className="flex items-end justify-between mb-8 gap-4">
          <div>
            <p className="eyebrow mb-2">{t("Sélection")}</p>
            <h2 className="section-title">{t("Annonces en vedette")}</h2>
            <p className="text-gray-500 text-sm mt-1">{t("Sélectionnées par nos experts")}</p>
          </div>
          <Link
            href="/annonces"
            className="flex items-center gap-1 text-sm text-navy font-semibold border border-navy/20 rounded-full px-4 py-2 hover:bg-navy hover:text-white transition-colors shrink-0"
          >
            {t("Voir tout")} <ArrowRight size={16} />
          </Link>
        </div>
        <GrilleRevelee className="grid md:grid-cols-3 gap-6" pas={130}>
          {featured.map((b) => (
            <PropertyCard key={b.id} bien={b} />
          ))}
        </GrilleRevelee>
      </section>

      <SectionPersonnalisee conteneur="max-w-7xl mx-auto px-4 pb-16" />

      {/* ── OUTILS ── */}
      <section className="max-w-7xl mx-auto px-4 pb-20">
        <Revelation>
          <p className="eyebrow block text-center mb-2">{t("Outils et services")}</p>
          <h2 className="section-title mb-2 text-center">{t("Décidez avec les bons chiffres")}</h2>
          <p className="text-gray-500 text-center mb-10">{t("Estimez et comparez avant de vous engager")}</p>
        </Revelation>
        <GrilleRevelee className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5" pas={70}>
          {[
            {
              href: "/estimer",
              icone: Home,
              couleur: "or" as const,
              titre: t("Estimer mon bien"),
              desc: t("La valeur de votre terrain ou villa, d'après les annonces comparables."),
            },
            {
              href: "/budget",
              flag: "simulateursCredit" as const,
              icone: Wallet,
              couleur: "vert" as const,
              titre: t("Calculer mon budget"),
              desc: t("Le prix maximum à viser selon vos revenus et votre apport."),
            },
            {
              href: "/frais",
              flag: "fraisAchat" as const,
              icone: Calculator,
              couleur: "navy" as const,
              titre: t("Simuler les frais"),
              desc: t("Notaire, droits d'enregistrement et crédit, poste par poste."),
            },
            {
              href: "/statistiques",
              icone: TrendingUp,
              couleur: "bleu" as const,
              titre: t("Suivre le marché"),
              desc: t("Prix médians par région et par type de bien."),
            },
            {
              href: "/quartiers",
              icone: MapPin,
              couleur: "rouge" as const,
              titre: t("Guide des quartiers"),
              desc: t("Prix au m² et annonces, quartier par quartier."),
            },
            {
              href: "/financement",
              flag: "simulateursCredit" as const,
              icone: Landmark,
              couleur: "vert" as const,
              titre: t("Comparer les crédits"),
              desc: t("Les mensualités de plusieurs banques, et un rappel sans engagement."),
            },
            {
              href: "/services",
              flag: "servicesCarte" as const,
              icone: BadgeCheck,
              couleur: "navy" as const,
              titre: t("Services d'experts"),
              desc: t("Rapport de titre, visite accompagnée, photos pro, bornage."),
            },
            {
              href: "/diaspora",
              icone: Globe2,
              couleur: "bleu" as const,
              titre: t("Acheter depuis l'étranger"),
              desc: t("Visite vidéo, procuration et conseiller dédié pour la diaspora."),
            },
          ].map(
            (o: {
              href: string;
              flag?: "simulateursCredit" | "fraisAchat" | "servicesCarte";
              icone: typeof Home;
              couleur: "or" | "vert" | "navy" | "bleu" | "rouge" | "gris";
              titre: string;
              desc: string;
            }) => {
              const carte = (
                <Link key={o.href} href={o.href} className="card card-hover carte-halo p-6 group flex flex-col">
                  <Pastille icone={o.icone} couleur={o.couleur} taille={48} className="icone-vivante mb-4" />
                  <h3 className="font-bold text-gray-900 mb-1">{o.titre}</h3>
                  <p className="text-gray-500 text-sm leading-relaxed flex-1">{o.desc}</p>
                  <span className="text-sm text-navy font-semibold mt-4 flex items-center gap-1 group-hover:gap-2 transition-all">
                    {t("Ouvrir")} <ArrowRight size={15} />
                  </span>
                </Link>
              );
              // Outils suspendus en attendant leur validation (Administration → Paramètres).
              return o.flag ? (
                <SiFonction key={o.href} flag={o.flag}>
                  {carte}
                </SiFonction>
              ) : (
                carte
              );
            },
          )}
        </GrilleRevelee>
      </section>

      {/* ── COMMENT ÇA MARCHE ── */}
      <section className="max-w-7xl mx-auto px-4 pb-20">
        <Revelation>
          <p className="eyebrow block text-center mb-2">{t("Le parcours")}</p>
          <h2 className="section-title mb-2 text-center">{t("Comment ça marche ?")}</h2>
          <p className="text-gray-500 text-center mb-10">{t("En 4 étapes simples, de la recherche à la remise des clés")}</p>
        </Revelation>
        <GrilleRevelee as="ol" className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5" pas={150}>
          {[
            {
              titre: t("Parcourez les annonces"),
              desc: t("Filtrez par région, superficie, prix et type. Chaque annonce affiche le badge TF de son statut de vérification."),
            },
            {
              titre: t("Vérifiez le Titre Foncier"),
              desc: t("Le résultat de la vérification apparaît directement sur la fiche : vérifié, en cours, non vérifié ou invalide."),
            },
            {
              titre: t("Soumettez une offre"),
              desc: t("Faites votre proposition en ligne. Le vendeur peut accepter, refuser ou contre-proposer. Tout est tracé."),
            },
            {
              titre: t("Signez avec un notaire"),
              desc: t("Un notaire partenaire prend en charge le compromis, l'acte de vente et l'enregistrement. Vous suivez tout en ligne."),
            },
          ].map((e, i) => (
            <li key={e.titre} className="card p-6 relative">
              <div className="font-display absolute end-4 top-2 text-6xl font-extrabold text-navy/[0.06] select-none" aria-hidden>
                {i + 1}
              </div>
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-zinc-800 to-navy-dark text-gold font-bold flex items-center justify-center mb-4">
                {i + 1}
              </div>
              <h3 className="font-bold text-gray-900 mb-1">{e.titre}</h3>
              <p className="text-gray-500 text-sm leading-relaxed">{e.desc}</p>
            </li>
          ))}
        </GrilleRevelee>
        <p className="text-center mt-6 text-sm">
          <Link href="/guides" className="text-gold font-medium hover:underline">
            {t("Lire le guide d'achat complet →")}
          </Link>
        </p>
      </section>

      {/* ── BADGE TF ── */}
      <section className="relative overflow-hidden bg-navy-dark text-white py-20">
        <div className="lueur lueur-2 -right-24 -top-24 w-96 h-96 bg-gold/15" aria-hidden />
        <div className="lueur lueur-1 -left-24 -bottom-32 w-80 h-80 bg-gold/15" aria-hidden />
        <div className="relative max-w-7xl mx-auto px-4 grid md:grid-cols-2 gap-10 items-center">
          <div>
            <p className="eyebrow mb-2">{t("Sécurité")}</p>
            <h2 className="text-2xl md:text-3xl font-extrabold mb-4">{t("Le badge TF, votre bouclier")}</h2>
            <p className="text-white/70 text-sm leading-relaxed">
              {t(
                "Le Titre Foncier est le document qui sécurise une propriété. Avant toute offre, le badge affiché sur chaque annonce vous indique où en est sa vérification : authenticité du titre, hypothèques, concordance du propriétaire et litiges en cours.",
              )}
            </p>
          </div>
          <GrilleRevelee as="ul" className="grid sm:grid-cols-2 gap-3" pas={120}>
            {[
              {
                icone: <CheckCircle2 size={16} className="text-green-light" />,
                titre: t("TF Vérifié"),
                desc: t("Titre authentifié, aucun litige ni hypothèque"),
              },
              { icone: <Clock size={16} className="text-gold" />, titre: t("En vérification"), desc: t("Dossier soumis, réponse sous 3 à 7 jours ouvrés") },
              {
                icone: <Circle size={16} className="text-white/60" />,
                titre: t("Non vérifié"),
                desc: t("Document non encore soumis : renseignez-vous avant toute offre"),
              },
              {
                icone: <XCircle size={16} className="text-[#F08A80]" />,
                titre: t("Invalide"),
                desc: t("Anomalie détectée : hypothèque, litige ou non-concordance"),
              },
            ].map((b) => (
              <li key={b.titre} className="bg-white/[0.06] border border-white/10 rounded-2xl p-5 backdrop-blur-sm hover:bg-white/10 transition-colors">
                <div className="font-semibold text-sm mb-1 flex items-center gap-1.5">
                  {b.icone} {b.titre}
                </div>
                <p className="text-white/60 text-xs leading-relaxed">{b.desc}</p>
              </li>
            ))}
          </GrilleRevelee>
        </div>
      </section>

      {/* ── RÉGIONS ── */}
      <section className="py-20">
        <div className="max-w-7xl mx-auto px-4">
          <Revelation>
            <p className="eyebrow block text-center mb-2">{t("Destinations")}</p>
            <h2 className="section-title mb-2 text-center">{t("Explorer par région")}</h2>
            <p className="text-gray-500 text-center mb-10">{t("Trouvez votre terrain ou villa partout au Sénégal")}</p>
          </Revelation>
          <GrilleRevelee className="grid grid-cols-2 md:grid-cols-4 gap-5" pas={100}>
            {REGIONS.map((r) => (
              <Link key={r.nom} href={`/annonces?region=${r.nom}`}>
                <div className="relative h-56 rounded-2xl overflow-hidden group cursor-pointer card-hover bg-gradient-to-br from-zinc-800 to-navy-dark shadow-carte">
                  <Image
                    src={r.img}
                    alt={r.nom}
                    fill
                    sizes="(min-width: 768px) 25vw, 50vw"
                    className="object-cover group-hover:scale-110 transition-transform duration-500"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-navy-dark/90 via-navy-dark/20 to-transparent" />
                  <div className="absolute bottom-4 start-4 end-4 text-white flex items-end justify-between gap-2">
                    <div>
                      <div className="font-display font-bold text-lg">{r.nom}</div>
                      <div className="text-xs text-white/75">
                        <NbAnnoncesRegion region={r.nom} />
                      </div>
                    </div>
                    <span className="w-8 h-8 rounded-full bg-white/15 border border-white/30 flex items-center justify-center group-hover:bg-gold group-hover:border-gold group-hover:text-navy-dark transition-colors">
                      <ArrowRight size={15} />
                    </span>
                  </div>
                </div>
              </Link>
            ))}
          </GrilleRevelee>
        </div>
      </section>

      {/* ── CTA AGENCES ── */}
      <Revelation as="section" className="max-w-7xl mx-auto px-4 pb-20">
        <div
          className="relative overflow-hidden rounded-2xl p-10 md:p-16 text-white text-center shadow-[0_30px_70px_-30px_rgba(255,107,26,0.55)]"
          style={{ background: "linear-gradient(135deg, #FF7A2E 0%, #F25A0F 55%, #D94A06 100%)" }}
        >
          <div className="lueur lueur-3 -right-16 -bottom-24 w-80 h-80 bg-white/20" aria-hidden />
          <h2 className="relative text-2xl md:text-4xl font-extrabold mb-3">{t("Vous êtes une agence ou un vendeur ?")}</h2>
          <p className="relative text-white/90 mb-8 max-w-lg mx-auto">
            {t("Publiez vos annonces, gérez vos dossiers et bénéficiez d'une visibilité maximale sur toute la plateforme.")}
          </p>
          <div className="relative flex flex-col sm:flex-row gap-3 justify-center">
            <Link
              href="/publier"
              className="bg-navy-dark text-white font-semibold px-5 py-2.5 rounded-lg hover:bg-black hover:-translate-y-px transition-all shadow-flottant"
            >
              {t("Publier une annonce")}
            </Link>
            <Link
              href="/tarifs"
              className="bg-white/15 border border-white/40 text-white font-semibold px-5 py-2.5 rounded-lg hover:bg-white/25 transition-colors"
            >
              {t("Voir les tarifs agence")}
            </Link>
          </div>
        </div>
      </Revelation>

      <HalosCartes />
    </div>
  );
}
