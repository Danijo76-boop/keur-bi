import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import Image from "next/image";
import Link from "next/link";
import "./globals.css";
import Navbar from "@/components/Navbar";
import ChargeurAnnonces from "@/components/ChargeurAnnonces";
import RapportErreurs from "@/components/RapportErreurs";
import MaintenanceGate from "@/components/MaintenanceGate";
import GardeVisiteur from "@/components/GardeVisiteur";
import PopupHost from "@/components/PopupHost";
import Assistant from "@/components/Assistant";
import SiFonction from "@/components/SiFonction";
import InstallerApplication from "@/components/InstallerApplication";
import BarreMobile from "@/components/BarreMobile";
import Newsletter from "@/components/Newsletter";
import DeconnexionInactivite from "@/components/DeconnexionInactivite";
import { SCRIPT_THEME } from "@/lib/theme";
import { AuthProvider } from "@/lib/auth";

// Polices incluses dans le projet (app/polices, licence OFL) : la construction du site ne dépend plus de
// Google Fonts, dont les pannes passagères faisaient échouer les déploiements. Rendu identique.
const inter = localFont({ src: "./polices/inter-latin-variable.woff2", weight: "100 900", display: "swap", variable: "--font-inter" });
const display = localFont({
  src: [
    { path: "./polices/plus-jakarta-sans-latin-600.woff2", weight: "600" },
    { path: "./polices/plus-jakarta-sans-latin-700.woff2", weight: "700" },
    { path: "./polices/plus-jakarta-sans-latin-800.woff2", weight: "800" },
  ],
  display: "swap",
  variable: "--font-display",
});

export const metadata: Metadata = {
  title: "KEUR GUI — Immobilier au Sénégal",
  description: "Achetez, vendez et louez des biens immobiliers au Sénégal : terrains, villas, appartements, avec des notaires partenaires.",
  applicationName: "KEUR GUI",
  // Application installée sur iPhone : plein écran, barre d'état aux couleurs du site, nom court sous l'icône.
  appleWebApp: { capable: true, title: "KEUR GUI", statusBarStyle: "black-translucent" },
  formatDetection: { telephone: false },
};

// Couleur de la barre du navigateur et de l'application installée sur téléphone.
export const viewport: Viewport = {
  themeColor: "#1B2A4A",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr" className={`${inter.variable} ${display.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: SCRIPT_THEME }} />
      </head>
      <body>
        <AuthProvider>
          <ChargeurAnnonces />
          <RapportErreurs />
          <Navbar />
          <main>
            <MaintenanceGate>
              <GardeVisiteur>{children}</GardeVisiteur>
            </MaintenanceGate>
          </main>
          <PopupHost />
          <DeconnexionInactivite />
          {/* Assistant affiché seulement quand la clé Anthropic est configurée (sinon il ne pourrait pas répondre). */}
          {process.env.ANTHROPIC_API_KEY && <Assistant />}
          <InstallerApplication />
          <footer className="relative bg-navy-dark text-white/60 text-sm pt-12 pb-8 mt-20 print:hidden">
            <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-gold via-gold-light to-blue" />
            <div className="max-w-7xl mx-auto px-4 flex flex-col md:flex-row justify-between gap-8">
              <div className="max-w-xs">
                <div className="flex items-center gap-2.5 mb-2">
                  <Image src="/logo.png" alt="" width={40} height={40} className="w-10 h-10 rounded-xl ring-1 ring-white/15" />
                  <span className="font-display text-white font-extrabold text-xl">
                    KEUR<span className="text-gold">GUI</span>
                  </span>
                </div>
                <p className="text-sm leading-relaxed">
                  La plateforme immobilière au Sénégal : annonces de terrains, villas et appartements, notaires partenaires, dossiers suivis de bout en bout.
                </p>
                <Newsletter />
              </div>
              <div className="flex gap-10 text-sm flex-wrap">
                <div>
                  <div className="text-white font-semibold mb-2">Plateforme</div>
                  <div className="flex flex-col gap-1">
                    <Link href="/annonces" className="hover:text-gold">
                      Annonces
                    </Link>
                    <Link href="/carte" className="hover:text-gold">
                      Carte interactive
                    </Link>
                    <Link href="/comparer" className="hover:text-gold">
                      Comparateur
                    </Link>
                    <Link href="/notaires" className="hover:text-gold">
                      Notaires
                    </Link>
                    <Link href="/quartiers" className="hover:text-gold">
                      Guide des quartiers
                    </Link>
                    <Link href="/statistiques" className="hover:text-gold">
                      Statistiques du marché
                    </Link>
                  </div>
                </div>
                <div>
                  <div className="text-white font-semibold mb-2">Ressources</div>
                  <div className="flex flex-col gap-1">
                    <Link href="/guides" className="hover:text-gold">
                      Guide d&apos;achat
                    </Link>
                    <Link href="/faq" className="hover:text-gold">
                      FAQ
                    </Link>
                    <Link href="/estimer" className="hover:text-gold">
                      Estimer mon bien
                    </Link>
                    <SiFonction flag="simulateursCredit">
                      <Link href="/budget" className="hover:text-gold">
                        Calculer mon budget
                      </Link>
                    </SiFonction>
                    <SiFonction flag="fraisAchat">
                      <Link href="/frais" className="hover:text-gold">
                        Simulateur de frais
                      </Link>
                    </SiFonction>
                    <SiFonction flag="simulateursCredit">
                      <Link href="/financement" className="hover:text-gold">
                        Comparer les crédits
                      </Link>
                    </SiFonction>
                    <SiFonction flag="servicesCarte">
                      <Link href="/services" className="hover:text-gold">
                        Services à la carte
                      </Link>
                    </SiFonction>
                    <Link href="/diaspora" className="hover:text-gold">
                      Espace diaspora
                    </Link>
                    <Link href="/tarifs" className="hover:text-gold">
                      Abonnements & plans
                    </Link>
                  </div>
                </div>
                <div>
                  <div className="text-white font-semibold mb-2">Légal</div>
                  <div className="flex flex-col gap-1">
                    <Link href="/legal/cgu" className="hover:text-gold">
                      CGU
                    </Link>
                    <Link href="/legal/confidentialite" className="hover:text-gold">
                      Confidentialité
                    </Link>
                    <Link href="/legal/mentions" className="hover:text-gold">
                      Mentions légales
                    </Link>
                    <Link href="/annonceurs" className="hover:text-gold">
                      Annoncer sur KEUR GUI
                    </Link>
                    <Link href="/contact" className="hover:text-gold">
                      Contact
                    </Link>
                  </div>
                </div>
              </div>
            </div>
            <div className="max-w-7xl mx-auto px-4 mt-10 pt-5 border-t border-white/10 text-xs flex flex-wrap justify-between gap-2">
              <span>© 2026 KEUR GUI · Dakar, Sénégal</span>
              <span>
                Développé par <span className="text-white/80 font-semibold">Danytech</span> ·{" "}
                <span title={process.env.NEXT_PUBLIC_COMMIT ? `Commit ${process.env.NEXT_PUBLIC_COMMIT}` : undefined}>
                  Version {process.env.NEXT_PUBLIC_VERSION}
                </span>
              </span>
            </div>
          </footer>
          <BarreMobile />
        </AuthProvider>
      </body>
    </html>
  );
}
