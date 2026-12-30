import type { Metadata } from "next";
import Link from "next/link";
import { AreasStrip } from "@/components/landing/areas-strip";
import { GatherHero } from "@/components/landing/gather-hero";
import { GroupReveal } from "@/components/landing/group-reveal";
import { StepsStack } from "@/components/landing/steps-stack";
import { PublicFooter } from "@/components/layout/public-footer";
import { SignedInRedirect } from "@/components/auth/signed-in-redirect";
import { PublicHeader } from "@/components/layout/public-header";
import { CtaBand } from "@/components/marketing/cta-band";
import { FaqList } from "@/components/marketing/faq-list";
import { Section, SectionHeading } from "@/components/marketing/section";
import { JsonLd } from "@/components/seo/json-ld";
import { HOME_FAQ } from "@/lib/marketing/faq";
import { faqPageSchema } from "@/lib/seo";
import { SITE_DESCRIPTION, SITE_NAME, SITE_URL, absoluteUrl } from "@/lib/site";
import { SUPPORT_EMAIL } from "@/lib/support";

export const metadata: Metadata = {
  alternates: { canonical: "/" },
};

const SAFETY = [
  "Revisamos cada perfil de mentora antes de publicarlo.",
  "Reportar o bloquear a alguien toma un clic, y el equipo revisa cada reporte.",
  "La videollamada va directo entre ustedes dos: no se graba y el chat no se guarda.",
  "Si tienes menos de 14 años, pedimos la autorización de tu madre, padre o tutor.",
];

export default function HomePage() {
  return (
    <div className="min-h-dvh overflow-x-clip">
      <JsonLd data={homeStructuredData()} />
      <SignedInRedirect />
      <PublicHeader />

      <main id="contenido">
        <GatherHero />
        <AreasStrip />
        <GroupReveal />
        <StepsStack />

        <Section labelledBy="para-quien">
          <SectionHeading
            id="para-quien"
            title="Dos lados de la misma comunidad."
            align="center"
          />
          <div className="mt-12 grid gap-5 md:grid-cols-2">
            <AudienceCard
              href="/para-mentees"
              label="Para mentees"
              title="Busco orientación"
              body="Escolares, preuniversitarias, universitarias y profesionales que quieren entrar o crecer en STEAM."
              cta="Cómo funciona para mentees"
              accent="brand"
            />
            <AudienceCard
              href="/para-mentoras"
              label="Para mentoras"
              title="Quiero compartir lo que sé"
              body="Profesionales STEAM que quieren abrir camino. Tú defines tus horarios y si tu sesión es gratuita o de pago."
              cta="Cómo ser mentora"
              accent="accent"
            />
          </div>
        </Section>

        <Section tone="ink" labelledBy="seguridad">
          <div className="grid gap-12 lg:grid-cols-2 lg:items-center">
            <SectionHeading
              id="seguridad"
              title="Un espacio cuidado, también para menores de edad."
              lead="La confianza es la base de una mentoría. Por eso estas reglas no son opcionales."
              tone="light"
            />
            <ul className="space-y-3">
              {SAFETY.map((item) => (
                <li
                  key={item}
                  className="flex gap-3 rounded-2xl border border-white/10 bg-white/5 p-4 text-sm leading-6 text-white/85"
                >
                  <CheckIcon />
                  {item}
                </li>
              ))}
              <li className="pt-2 text-sm">
                <Link
                  href="/help"
                  className="text-accent-300 font-semibold underline"
                >
                  Ayuda, reglas de la comunidad y emergencias
                </Link>
              </li>
            </ul>
          </div>
        </Section>

        <Section labelledBy="preguntas-title" id="preguntas">
          <div className="grid gap-10 lg:grid-cols-[0.8fr_1.2fr]">
            <SectionHeading
              id="preguntas-title"
              title="Lo que más nos preguntan."
              lead={
                SUPPORT_EMAIL ? (
                  <>
                    ¿Otra duda? Escríbenos a{" "}
                    <a
                      href={`mailto:${SUPPORT_EMAIL}`}
                      className="text-brand-700 underline"
                    >
                      {SUPPORT_EMAIL}
                    </a>
                    .
                  </>
                ) : (
                  "¿Otra duda? Visita la página de ayuda."
                )
              }
            />
            <FaqList items={HOME_FAQ} />
          </div>
        </Section>

        <CtaBand
          title="¿Lista para tu primera conversación?"
          lead="Crear tu cuenta es gratis. Explora mentoras y reserva cuando estés lista."
          primary={{ href: "/register", label: "Crear mi cuenta" }}
          secondary={{ href: "/mentors", label: "Ver mentoras" }}
        />
      </main>

      <PublicFooter />
    </div>
  );
}

function AudienceCard({
  href,
  label,
  title,
  body,
  cta,
  accent,
}: {
  href: string;
  label: string;
  title: string;
  body: string;
  cta: string;
  accent: "brand" | "accent";
}) {
  return (
    <Link
      href={href}
      className={
        "group focus-visible:ring-brand-500 relative flex flex-col overflow-hidden rounded-[2rem] border p-7 transition hover:-translate-y-0.5 hover:shadow-xl focus-visible:ring-2 focus-visible:outline-none sm:p-9 " +
        (accent === "brand"
          ? "border-brand-200 bg-brand-50"
          : "border-accent-300/60 bg-accent-100/60")
      }
    >
      <span
        className={
          "text-xs font-semibold tracking-[0.16em] uppercase " +
          (accent === "brand" ? "text-brand-700" : "text-accent-600")
        }
      >
        {label}
      </span>
      <span className="font-display text-ink mt-3 text-2xl font-bold tracking-tight sm:text-3xl">
        {title}
      </span>
      <span className="text-muted mt-3 max-w-md text-sm leading-6 sm:text-base">
        {body}
      </span>
      <span className="text-ink mt-8 inline-flex items-center gap-2 text-sm font-semibold">
        {cta}
        <span
          aria-hidden="true"
          className="transition group-hover:translate-x-1"
        >
          →
        </span>
      </span>
    </Link>
  );
}

function CheckIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 20 20"
      className="text-accent-300 mt-0.5 size-5 shrink-0"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="m5 10.5 3 3 7-7" />
    </svg>
  );
}

function homeStructuredData() {
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": `${SITE_URL}/#organization`,
        name: SITE_NAME,
        url: absoluteUrl("/"),
        logo: absoluteUrl("/icon.svg"),
        description: SITE_DESCRIPTION,
        areaServed: [
          { "@type": "Country", name: "Perú" },
          { "@type": "Place", name: "Latinoamérica" },
        ],
        knowsAbout: [
          "Mentoría",
          "Ciencia",
          "Tecnología",
          "Ingeniería",
          "Arte",
          "Matemáticas",
          "Orientación vocacional",
        ],
        ...(SUPPORT_EMAIL
          ? {
              contactPoint: {
                "@type": "ContactPoint",
                contactType: "customer support",
                email: SUPPORT_EMAIL,
                availableLanguage: ["es"],
              },
            }
          : {}),
      },
      {
        "@type": "WebSite",
        "@id": `${SITE_URL}/#website`,
        name: SITE_NAME,
        url: absoluteUrl("/"),
        inLanguage: "es-PE",
        publisher: { "@id": `${SITE_URL}/#organization` },
      },
      {
        "@type": "Service",
        name: "Mentoría STEAM 1 a 1",
        serviceType: "Mentoría por videollamada",
        provider: { "@id": `${SITE_URL}/#organization` },
        audience: {
          "@type": "Audience",
          audienceType:
            "Mujeres y niñas interesadas en ciencia, tecnología, ingeniería, arte y matemáticas",
        },
        areaServed: "Latinoamérica",
        availableChannel: {
          "@type": "ServiceChannel",
          serviceUrl: absoluteUrl("/mentors"),
        },
      },
      faqPageSchema(HOME_FAQ),
    ],
  };
}
