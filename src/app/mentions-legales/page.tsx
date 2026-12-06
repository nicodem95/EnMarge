import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";

export const metadata: Metadata = {
  title: "Mentions légales — En Marge",
  description: "Éditeur, hébergement et informations sur les données utilisées par En Marge.",
};

const contactEmail = "millon.nicolas@gmail.com";

export default function LegalPage() {
  return (
    <div className="legal-shell">
      <header className="legal-header">
        <Link className="wordmark" href="/" aria-label="En Marge — accueil">en marge<span>.</span></Link>
        <Link className="text-button" href="/"><ArrowLeft size={17} /> Retour à l’agenda</Link>
      </header>
      <main className="legal-main">
        <div className="legal-intro">
          <p className="eyebrow">EN MARGE / INFORMATIONS LÉGALES</p>
          <h1>Mentions <em>légales.</em></h1>
          <p>Qui édite En Marge, où l’application est hébergée et comment contacter son éditeur.</p>
        </div>

        <section className="legal-section" aria-labelledby="legal-publisher">
          <h2 id="legal-publisher">Éditeur du site</h2>
          <dl className="legal-details">
            <div><dt>Éditeur</dt><dd>Nicolas Millon</dd></div>
            <div><dt>Statut</dt><dd>Projet personnel non professionnel</dd></div>
            <div><dt>Adresse e-mail</dt><dd><a className="legal-inline-link" href={`mailto:${contactEmail}`}>{contactEmail}</a></dd></div>
          </dl>
        </section>

        <section className="legal-section" aria-labelledby="legal-director">
          <h2 id="legal-director">Direction de la publication</h2>
          <p>Nicolas Millon</p>
        </section>

        <section className="legal-section" aria-labelledby="legal-host">
          <h2 id="legal-host">Hébergement</h2>
          <p>L’application et ses services web sont hébergés par Vercel.</p>
          <address>Vercel Inc.<br />440 N Barranca Avenue #4133<br />Covina, CA 91723, États-Unis</address>
          <a className="legal-inline-link" href="https://vercel.com/legal/privacy-notice">Informations sur Vercel</a>
        </section>

        <section className="legal-section" aria-labelledby="legal-database">
          <h2 id="legal-database">Hébergement des données</h2>
          <p>Les comptes et sessions de connexion, les matières, les rendus, les étapes et les abonnements aux rappels sont stockés dans une base de données hébergée chez Neon. La connexion avec Google et l’hébergement de l’application chez Vercel sont des services distincts.</p>
          <a className="legal-inline-link" href="https://neon.com/privacy-policy">Confidentialité chez Neon (Databricks)</a>
        </section>

        <section className="legal-section" aria-labelledby="legal-data">
          <h2 id="legal-data">Données personnelles et cookies</h2>
          <p>La connexion Google permet d’identifier ton compte et de retrouver ton agenda sur tes appareils. Les informations de compte, les matières, les rendus et les étapes sont enregistrés dans la base de données Neon pour faire fonctionner ce service.</p>
          <p>Des cookies techniques maintiennent la connexion et la session de démonstration. Le stockage local de ton navigateur conserve les réglages d’apparence et une copie du planning pour la reprise après une interruption de connexion.</p>
          <p>Tu peux modifier ton planning et effacer tes matières, rendus et étapes depuis Profil, dans « Gestion des données ». L’effacement exige une confirmation et la saisie du mot EFFACER ; il ne supprime ni ton compte Google ni ton compte En Marge. Pour demander l’accès, la rectification ou la suppression des autres données associées à En Marge, contacte l’éditeur à l’adresse ci-dessous.</p>
          <a className="legal-inline-link" href={`mailto:${contactEmail}`}>{contactEmail}</a>
          <p>Tu peux également adresser une réclamation à la <a href="https://www.cnil.fr/fr/adresser-une-plainte">CNIL</a>.</p>
        </section>

        <section className="legal-section" aria-labelledby="legal-notifications">
          <h2 id="legal-notifications">Notifications</h2>
          <p>Les rappels push sont facultatifs et ne sont activés qu’après ton accord sur l’appareil. Leur abonnement est enregistré pour transmettre les rappels au service de notifications de ton navigateur ou de ton appareil. Les titres des devoirs et des étapes ne figurent pas dans les messages push.</p>
          <p>Tu peux désactiver les rappels dans Profil. Une déconnexion arrête les envois de cet appareil.</p>
        </section>

        <section className="legal-section" aria-labelledby="legal-statistics">
          <h2 id="legal-statistics">Statistiques de fréquentation</h2>
          <p>Aucun outil de statistiques de fréquentation n’est intégré à En Marge. L’hébergeur peut traiter des journaux techniques nécessaires au fonctionnement et à la sécurité du site.</p>
        </section>

        <footer className="legal-footer">
          <p>Dernière mise à jour : 6 décembre 2026.</p>
          <Link className="text-button" href="/"><ArrowLeft size={17} /> Revenir à mon agenda</Link>
        </footer>
      </main>
    </div>
  );
}
