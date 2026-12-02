"use client";

import {Fragment, useState} from "react";
import Link from "next/link";
import GoogleAdSense from "@/components/common/GoogleAdSense";
import GoogleAdSenseScript from "@/components/common/GoogleAdSenseScript";
import SimpleTooltip from "@/components/common/SimpleTooltip";
import PersonImage from "@/components/utils/PersonImage";
import {formatEditionDate} from "./formatEditionDate";
import "./MonthlyEdition.css";

const NEW_PEOPLE_PAGE = 12;

function formatLifespan(person, locale, bornLabel) {
  function year(value) {
    if (value == null) return "";
    if (value > 0) return value.toLocaleString(locale, {useGrouping: false});
    const date = new Date(0);
    date.setUTCFullYear(1 + value);
    return new Intl.DateTimeFormat(locale, {year: "numeric", era: "short", timeZone: "UTC"}).format(date);
  }

  const born = year(person.birthyear);
  if (person.deathyear != null) return `${born}–${year(person.deathyear)}`;
  return born ? `${bornLabel} ${born}` : "";
}

function anomalyTier(score) {
  if (score >= 500) return "hot";
  if (score >= 100) return "warm";
  return "cool";
}

function getViewLabels(year, monthNum, locale) {
  const currentDate = new Date(Date.UTC(year, monthNum - 1, 1));
  const previousDate = new Date(Date.UTC(year, monthNum - 2, 1));

  return {
    previous: new Intl.DateTimeFormat(locale, {
      month: "short",
      timeZone: "UTC",
    }).format(previousDate),
    current: new Intl.DateTimeFormat(locale, {
      month: "long",
      timeZone: "UTC",
    }).format(currentDate),
  };
}

function withLocalePrefix(pathname, localePrefix) {
  if (!localePrefix || !pathname.startsWith("/")) return pathname;
  if (pathname === localePrefix || pathname.startsWith(`${localePrefix}/`)) {
    return pathname;
  }
  return `${localePrefix}${pathname}`;
}

function localizeEditorialHtml(html, localePrefix) {
  return html.replace(/href="(\/[^"]*)"/g, (match, href) => {
    return `href="${withLocalePrefix(href, localePrefix)}"`;
  });
}

export default function MonthlyEdition({edition, locale}) {
  const [searchQuery, setSearchQuery] = useState("");
  const [showFallers, setShowFallers] = useState(false);
  const [visibleCount, setVisibleCount] = useState(50);
  const [newPeopleCount, setNewPeopleCount] = useState(NEW_PEOPLE_PAGE);
  const newPeople = edition.newPeople || [];
  // Newer editions split the editorial into headed sections; older ones are
  // three plain paragraphs (intro / middle / conclusion).
  const editorialSections = edition.editorial.sections || [
    {
      paragraphs: [
        edition.editorial.intro,
        edition.editorial.middle,
        edition.editorial.conclusion,
      ],
    },
  ];

  const {labels, language} = edition;
  const issueDate = formatEditionDate(edition.key, language);
  const localePrefix = locale === "en" ? "" : `/${locale}`;
  const deceasedSlugs = new Set(edition.deceasedSlugs || []);
  const viewLabels = getViewLabels(edition.year, edition.monthNum, language);
  const compact = new Intl.NumberFormat(language, {notation: "compact", maximumFractionDigits: 1});
  const decimal = new Intl.NumberFormat(language, {maximumFractionDigits: 2});
  const topRiser = edition.trends[0];
  // Combine and filter table data
  const tableData = showFallers ? edition.fallers : edition.trends;
  const filtered = searchQuery
    ? tableData.filter(t =>
        t.title.toLowerCase().includes(searchQuery.toLowerCase()),
      )
    : tableData;
  const visible = filtered.slice(0, visibleCount);

  return (
    <div className="monthly-edition" lang={language} dir={language === "ar" ? "rtl" : "ltr"}>
      {/* Main Layout */}
      <div className="monthly-layout">
        {/* Sidebar */}
        <aside className="monthly-sidebar">
          <h2 className="monthly-sidebar-title">{labels.curator}</h2>
          <p className="monthly-sidebar-subtitle">{labels.archive}</p>
          <ul className="monthly-sidebar-nav">
            <li>
              <a href="#big-story" className="active">
                <span className="nav-icon">&#10022;</span> {labels.story}
              </a>
            </li>
            <li>
              <a href="#movers">
                <span className="nav-icon">&#8599;</span> {labels.trending}
              </a>
            </li>
            {newPeople.length > 0 && (
              <li>
                <a href="#new-to-pantheon">
                  <span className="nav-icon">&#10010;</span> {labels.newcomers}
                </a>
              </li>
            )}
            <li>
              <a href="#deep-dive">
                <span className="nav-icon">&#9783;</span> {labels.deepDive}
              </a>
            </li>
          </ul>

          {edition.archive && edition.archive.length > 1 && (
            <>
              <p className="monthly-sidebar-archive-heading">{labels.past}</p>
              <ul className="monthly-sidebar-archive">
                {[...edition.archive]
                  .reverse()
                  .map(item => {
                    const isCurrent =
                      item.year === edition.year && item.month === edition.month;
                    return (
                      <li key={`${item.year}-${item.month}`}>
                        {isCurrent ? (
                          <span className="monthly-sidebar-archive-current">
                            {formatEditionDate(item.key, language, "short")}
                          </span>
                        ) : (
                          <Link
                            href={`${item.locales.includes(locale) ? localePrefix : ""}/monthly/${item.year}/${item.month}`}
                          >
                            {formatEditionDate(item.key, language, "short")}
                          </Link>
                        )}
                      </li>
                    );
                  })}
              </ul>
            </>
          )}
        </aside>

        {/* Content */}
        <article className="monthly-content">
          {/* Hero */}
          <section id="big-story" className="monthly-hero">
            <p className="monthly-hero-label">
              {labels.story} &mdash; {issueDate}
            </p>
            <h1 className="monthly-hero-headline">{edition.headline}</h1>
            <div className="monthly-hero-image-wrap">
              {edition.heroImage && (
                <div className="image">
                  <img
                    src={edition.heroImage}
                    alt={edition.heroAlt || issueDate}
                    fetchPriority="high"
                  />
                </div>
              )}
              <div className="monthly-hero-quote">
                &ldquo;{edition.subhead}&rdquo;
              </div>
            </div>
          </section>

          {/* Editorial */}
          <section className="monthly-editorial">
            {editorialSections.map((section, sectionIndex) => (
              <Fragment key={section.heading || sectionIndex}>
                {section.heading && (
                  <h3 className="monthly-editorial-heading">
                    {section.heading}
                  </h3>
                )}
                {section.paragraphs.map((html, paragraphIndex) => (
                  <p
                    key={paragraphIndex}
                    className={
                      sectionIndex === 0 && paragraphIndex === 0
                        ? "monthly-editorial-intro"
                        : undefined
                    }
                    dangerouslySetInnerHTML={{
                      __html: localizeEditorialHtml(html, localePrefix),
                    }}
                  />
                ))}
              </Fragment>
            ))}
          </section>

          {/* Stats */}
          <div className="monthly-stats">
            <div className="monthly-stat">
              <span className="monthly-stat-label">
                {labels.ratio}
              </span>
              <span className="monthly-stat-value">
                {decimal.format(topRiser?.ratio || 0)}×
              </span>
            </div>
            <div className="monthly-stat">
              <span className="monthly-stat-label">
                {labels.diff}
              </span>
              <span className="monthly-stat-value">
                {compact.format(topRiser?.diff || 0)}
              </span>
            </div>
          </div>

          <GoogleAdSenseScript />
          <div className="monthly-ad" key={`${edition.key}-${locale}`}>
            <GoogleAdSense
              adClient="ca-pub-1706971377772539"
              adSlot="4694641051"
              adFormat="horizontal"
              style={{display: "block", width: "100%"}}
            />
          </div>

          <hr className="monthly-divider" />

          {/* The Movers */}
          <section id="movers">
            <div className="monthly-section-header">
              <h2 className="monthly-section-title">{labels.movers}</h2>
              <a href="#deep-dive" className="monthly-section-link">
                {labels.all}
              </a>
            </div>

            {/* Row 1: Top Risers */}
            <h3 className="monthly-movers-row-label rising">{labels.rising}</h3>
            <div className="monthly-movers-grid">
              {edition.movers
                .filter(m => m.direction === "rising")
                .map(mover => (
                  <div key={mover.slug} className="monthly-mover-card">
                    <div className="monthly-mover-image">
                      <Link href={`${localePrefix}/profile/person/${mover.slug}`}>
                        <PersonImage
                          person={mover}
                          src={
                            mover.wpId
                              ? `/profile/people/${mover.wpId}.jpg`
                              : undefined
                          }
                          fallbackSrc="https://static.pantheon.world/icons/icon-person.svg"
                          alt={mover.name}
                        />
                      </Link>
                      <span className="monthly-mover-badge rising">
                        &#8599; {labels.rising}
                      </span>
                    </div>
                    <div className="monthly-mover-name-row">
                      <span className="monthly-mover-name">{mover.name}</span>
                      <span className="monthly-mover-diff rising">
                        {compact.format(mover.diff)}
                      </span>
                    </div>
                    <p className="monthly-mover-summary">{mover.summary}</p>
                    <span className="monthly-mover-meta">
                      {labels.anomaly} {decimal.format(mover.score)} · {labels.rank} {decimal.format(mover.rank)}
                    </span>
                  </div>
                ))}
            </div>

            {/* Row 2: Top Decreasers */}
            <h3 className="monthly-movers-row-label falling">{labels.falling}</h3>
            <div className="monthly-movers-grid">
              {edition.movers
                .filter(m => m.direction === "falling")
                .map(mover => (
                  <div key={mover.slug} className="monthly-mover-card">
                    <div className="monthly-mover-image">
                      <Link href={`${localePrefix}/profile/person/${mover.slug}`}>
                        <PersonImage
                          person={mover}
                          src={
                            mover.wpId
                              ? `/profile/people/${mover.wpId}.jpg`
                              : undefined
                          }
                          fallbackSrc="https://static.pantheon.world/icons/icon-person.svg"
                          alt={mover.name}
                        />
                      </Link>
                      <span className="monthly-mover-badge falling">
                        &#8600; {labels.falling}
                      </span>
                    </div>
                    <div className="monthly-mover-name-row">
                      <span className="monthly-mover-name">{mover.name}</span>
                      <span className="monthly-mover-diff falling">
                        {compact.format(mover.diff)}
                      </span>
                    </div>
                    <p className="monthly-mover-summary">{mover.summary}</p>
                    <span className="monthly-mover-meta">
                      {labels.anomaly} {decimal.format(mover.score)} · {labels.rank} {decimal.format(mover.rank)}
                    </span>
                  </div>
                ))}
            </div>
          </section>

          <hr className="monthly-divider" />

          {/* New to Pantheon: people added during the edition month */}
          {newPeople.length > 0 && (
            <>
              <section id="new-to-pantheon" className="monthly-newcomers">
                <div className="monthly-section-header">
                  <h2 className="monthly-section-title">
                    {labels.newThisMonth}
                  </h2>
                  <a
                    href={`${localePrefix}/profile/recently-added`}
                    className="monthly-section-link"
                  >
                    {labels.recent}
                  </a>
                </div>
                {edition.newPeopleIntro?.length > 0 && (
                  <div className="monthly-editorial monthly-newcomers-story">
                    {edition.newPeopleIntro.map((html, index) => (
                      <p
                        key={index}
                        dangerouslySetInnerHTML={{
                          __html: localizeEditorialHtml(html, localePrefix),
                        }}
                      />
                    ))}
                  </div>
                )}
                <p className="monthly-newcomers-note">
                  {labels.inclusion} ({decimal.format(newPeople.length)})
                </p>
                <ol className="monthly-newcomers-grid">
                  {newPeople.slice(0, newPeopleCount).map(person => (
                    <li key={person.slug} className="monthly-newcomer">
                      <Link
                        href={`${localePrefix}/profile/person/${person.slug}`}
                        className="monthly-newcomer-link"
                      >
                        <PersonImage
                          person={person}
                          src={person.id ? `/profile/people/${person.id}.jpg` : undefined}
                          fallbackSrc="https://static.pantheon.world/icons/icon-person.svg"
                          alt={person.name}
                          className="monthly-newcomer-avatar"
                        />
                        <span className="monthly-newcomer-text">
                          <span className="monthly-newcomer-name">{person.name}</span>
                          <span className="monthly-newcomer-meta">
                            {[person.occupation, formatLifespan(person, language, labels.born)]
                              .filter(Boolean)
                              .join(" · ")}
                          </span>
                          <span className="monthly-newcomer-langs">
                            {labels.languages} · {decimal.format(person.languages)}
                          </span>
                        </span>
                      </Link>
                    </li>
                  ))}
                </ol>
                {newPeopleCount < newPeople.length && (
                  <div className="monthly-show-more">
                    <button
                      onClick={() =>
                        setNewPeopleCount(prev => prev + NEW_PEOPLE_PAGE * 4)
                      }
                    >
                      {labels.more} ({decimal.format(newPeople.length - newPeopleCount)})
                    </button>
                  </div>
                )}
              </section>

              <hr className="monthly-divider" />
            </>
          )}

          {/* The Deep Dive */}
          <section id="deep-dive" className="monthly-deepdive">
            <div className="monthly-section-header">
              <h2 className="monthly-section-title">{labels.deepDive}</h2>
            </div>
            <p className="monthly-deepdive-description">
              {labels.dataset}
            </p>

            <div className="monthly-deepdive-controls">
              <input
                type="text"
                className="monthly-deepdive-search"
                placeholder={labels.search}
                aria-label={labels.search}
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
              />
              <button
                className={`monthly-deepdive-filter-btn ${!showFallers ? "active" : ""}`}
                onClick={() => {
                  setShowFallers(false);
                  setVisibleCount(50);
                }}
              >
                {labels.risers}
              </button>
              <button
                className={`monthly-deepdive-filter-btn ${showFallers ? "active" : ""}`}
                onClick={() => {
                  setShowFallers(true);
                  setVisibleCount(50);
                }}
              >
                {labels.fallers}
              </button>
            </div>

            <div className="monthly-table-scroll">
              <table className="monthly-table">
                <thead>
                  <tr>
                    <th>{labels.rank}</th>
                    <th>{labels.person}</th>
                    <th>{viewLabels.previous} · {labels.views}</th>
                    <th>{viewLabels.current} · {labels.views}</th>
                    <th className="align-right">{labels.ratio}</th>
                    <th className="align-right">
                      <SimpleTooltip
                        content={labels.tooltip}
                        placement="top"
                      >
                        <span className="monthly-tooltip-trigger">
                          {labels.anomaly}
                        </span>
                      </SimpleTooltip>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {visible.map((row, i) => (
                    <tr key={row.slug}>
                      <td>
                        <span className="monthly-table-rank">
                          {decimal.format(i + 1)}
                        </span>
                      </td>
                      <td className="monthly-table-person">
                        <Link href={`${localePrefix}/profile/person/${row.slug}`}>
                          <span className="monthly-table-person-cell">
                            <PersonImage
                              person={row}
                              src={
                                row.wpId
                                  ? `/profile/people/${row.wpId}.jpg`
                                  : undefined
                              }
                              fallbackSrc="https://static.pantheon.world/icons/icon-person.svg"
                              alt={row.title}
                              className="monthly-table-avatar"
                            />
                            <span className="monthly-table-person-text">
                              <span className="monthly-table-person-name">
                                {row.title}
                                {deceasedSlugs.has(row.slug) && (
                                  <SimpleTooltip
                                    content={`${row.title} · ${labels.deceased} · ${issueDate}`}
                                    placement="top"
                                  >
                                    <img
                                      src="/images/monthly/wreath.png"
                                      alt={labels.deceased}
                                      className="monthly-table-wreath"
                                    />
                                  </SimpleTooltip>
                                )}
                              </span>
                              {row.description && (
                                <span className="monthly-table-person-description">
                                  {row.description}
                                </span>
                              )}
                            </span>
                          </span>
                        </Link>
                      </td>
                      <td className="monthly-table-views">
                        {compact.format(row.prevViews)}
                      </td>
                      <td className="monthly-table-views">
                        {compact.format(row.latestViews)}
                      </td>
                      <td className="align-right">{decimal.format(row.ratio)}×</td>
                      <td className="align-right">
                        <span
                          className={`monthly-anomaly-pill ${anomalyTier(row.anomalyScore)}`}
                        >
                          {decimal.format(row.anomalyScore)}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {visibleCount < filtered.length && (
              <div className="monthly-show-more">
                <button onClick={() => setVisibleCount(prev => prev + 20)}>
                  {labels.more}
                </button>
              </div>
            )}
          </section>
        </article>
      </div>
    </div>
  );
}
