import {notFound} from "next/navigation";
import {editionLocales, editionPath, getEdition} from "@/components/monthly/data/editions";
import MonthlyEdition from "@/components/monthly/MonthlyEdition";

import {buildCanonical, buildLanguageAlternates, SITE_URL} from "@/app/utils/hreflang";
import {getOpenGraphLocale} from "@/app/utils/exploreSocial";
import {formatEditionDate} from "@/components/monthly/formatEditionDate";

function editionSeo(edition) {
  const issueTitle = `${edition.labels.publication} · ${formatEditionDate(edition.key, edition.language)}`;
  const url = buildCanonical(edition.language, editionPath(edition.key));
  const share = edition.shareImage
    ? {url: `${SITE_URL}${edition.shareImage}`, width: 1200, height: 630}
    : edition.heroImage
      ? {url: `${SITE_URL}${edition.heroImage}`}
      : {url: `${SITE_URL}/images/pantheon-share.jpg`};
  return {
    url,
    title: `${edition.headline} — ${issueTitle}`,
    description: edition.subhead,
    image: {...share, alt: edition.heroAlt || issueTitle},
  };
}

export async function generateMetadata(props) {
  const {locale, year, month} = await props.params;
  const edition = await getEdition(year, month, locale);
  if (!edition) return {};

  const {url, title, description, image} = editionSeo(edition);
  return {
    title,
    description,
    alternates: {
      canonical: url,
      ...(editionLocales(edition.key).length > 1 && {languages: buildLanguageAlternates(editionPath(edition.key))}),
    },
    openGraph: {
      title,
      description,
      url,
      type: "article",
      siteName: "Pantheon",
      locale: getOpenGraphLocale(edition.language),
      ...(edition.published ? {publishedTime: edition.published} : {}),
      images: [image],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [image],
    },
  };
}

export default async function MonthlyPage(props) {
  const {locale, year, month} = await props.params;
  const edition = await getEdition(year, month, locale);
  if (!edition) notFound();

  const {url, title, description, image} = editionSeo(edition);
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: edition.headline,
    name: title,
    description,
    url,
    mainEntityOfPage: url,
    inLanguage: edition.language,
    image: [...new Set([image.url, edition.heroImage && `${SITE_URL}${edition.heroImage}`].filter(Boolean))],
    ...(edition.published ? {datePublished: edition.published, dateModified: edition.published} : {}),
    author: {"@type": "Organization", name: "Pantheon", url: SITE_URL},
    publisher: {"@type": "Organization", name: "Pantheon", url: SITE_URL},
    mentions: edition.trends.slice(0, 10).map(row => ({
      "@type": "Person",
      name: row.title,
      url: buildCanonical(edition.language, `/profile/person/${encodeURIComponent(row.slug)}`),
    })),
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{__html: JSON.stringify(jsonLd).replace(/</g, "\\u003c")}}
      />
      <MonthlyEdition edition={edition} locale={locale} />
    </>
  );
}
