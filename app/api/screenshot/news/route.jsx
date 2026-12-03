import dayjs from "dayjs";
import {ImageResponse} from "next/og";
import {NextResponse} from "next/server";
import {OG_CACHE_CONTROL} from "../helpers/cache";
import {fetchPersonImageWithFallback} from "../helpers/personImage";
import {getSupportedLocale, isArabicLocale} from "../helpers/locale";
import {loadLocalizedGoogleFonts} from "../helpers/localizedFont";
import {createArabicNewsCard} from "../helpers/arabicNewsCard";
import {safeFetchArray} from "@/app/utils/safeFetch";
import {REVALIDATE_PERIODS} from "@/app/constants";
import {getTranslations} from "@/app/translations";

// Share card for /news: the day's title and date beside the people trending
// most in that language, the same list the page opens with.
export const runtime = "nodejs";

const PORTRAITS = 6;
const PORTRAIT_SIZE = 176;
const GAP = 14;
// Until the day's trends are in, the trends API falls back to an earlier day,
// so today's card is kept only as long as the page (two hours). Past days are
// settled and use the usual long cache.
const TODAY_CACHE_CONTROL =
  "public, max-age=3600, s-maxage=7200, stale-while-revalidate=3600";

async function fetchPublicAsset(request, assetPath) {
  const response = await fetch(new URL(assetPath, request.url));
  if (!response.ok) {
    throw new Error(`Failed to fetch asset ${assetPath}: ${response.status}`);
  }
  return response.arrayBuffer();
}

export async function GET(request) {
  const {searchParams} = new URL(request.url);
  const locale = getSupportedLocale(searchParams.get("lang"));
  const t = getTranslations(locale);

  const today = dayjs().format("YYYY-MM-DD");
  const date = searchParams.get("date") || today;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || dayjs(date).format("YYYY-MM-DD") !== date || date > today) {
    return new NextResponse("Invalid date", {status: 400});
  }

  // The page for a day shows the previous day's trends.
  const trendsDate = dayjs(date).subtract(1, "day").format("YYYY-MM-DD");
  const trendsUrl = new URL(`/api/wikiTrends?lang=${locale}&date=${trendsDate}&limit=16`, request.url);
  const people = (await safeFetchArray(trendsUrl.toString(), {
    next: {revalidate: REVALIDATE_PERIODS.SHORT * 2},
  })).slice(0, PORTRAITS);

  const title = t.news.pageTitle;
  const dateLabel = new Intl.DateTimeFormat(locale, {
    year: "numeric", month: "long", day: "numeric", timeZone: "UTC",
  }).format(new Date(`${date}T12:00:00Z`));

  const arabic = isArabicLocale(locale);
  const [MarcellusfontData, localizedFonts, portraits] = await Promise.all([
    fetchPublicAsset(request, "/fonts/Marcellus-Regular.ttf"),
    arabic ? [] : loadLocalizedGoogleFonts(locale, `${title}${dateLabel}`, "NewsText"),
    Promise.all(people.map(person =>
      fetchPersonImageWithFallback(request.url, person).catch(() => null))),
  ]);
  const textFont = localizedFonts.length ? "NewsText" : "Marcellus,Times,serif";
  const respond = png => new NextResponse(png, {
    status: 200,
    headers: {
      "content-type": "image/png",
      "cache-control": people.length && date < today ? OG_CACHE_CONTROL : TODAY_CACHE_CONTROL,
    },
  });

  try {
    if (arabic) {
      return respond(await createArabicNewsCard({
        title, dateLabel, portraits, marcellusData: MarcellusfontData,
      }));
    }
    const imageResponse = new ImageResponse(
      (
        <div
          style={{
            background: "#f4f4f1",
            display: "flex",
            fontFamily: "Marcellus,Times,serif",
            height: "100%",
            width: "100%",
          }}
        >
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              justifyContent: "center",
              alignItems: people.length ? "flex-start" : "center",
              width: people.length ? "44%" : "100%",
              padding: "0 30px 0 70px",
            }}
          >
            <div style={{color: "#9e978d", fontSize: "26px", letterSpacing: "0.35rem"}}>
              PANTHEON
            </div>
            <div
              style={{
                color: "#2a2a2a",
                fontFamily: textFont,
                fontSize: title.length > 26 ? "50px" : "60px",
                lineHeight: 1.12,
                margin: "20px 0 26px",
              }}
            >
              {title}
            </div>
            <div style={{color: "#555", fontFamily: textFont, fontSize: "30px"}}>
              {dateLabel}
            </div>
          </div>
          {people.length > 0 && (
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                width: "56%",
                paddingRight: "50px",
              }}
            >
              <div
                style={{
                  display: "flex",
                  flexWrap: "wrap",
                  gap: `${GAP}px`,
                  width: `${3 * PORTRAIT_SIZE + 2 * GAP}px`,
                }}
              >
                {people.map((person, index) => (
                  <div
                    key={person.slug}
                    style={{
                      width: `${PORTRAIT_SIZE}px`,
                      height: `${PORTRAIT_SIZE}px`,
                      display: "flex",
                      position: "relative",
                      overflow: "hidden",
                      background: "#ddd",
                      border: "3px solid #fff",
                      boxShadow: "0 2px 8px rgba(0,0,0,0.12)",
                    }}
                  >
                    {portraits[index] && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={portraits[index]}
                        alt=""
                        width={PORTRAIT_SIZE}
                        height={PORTRAIT_SIZE}
                        style={{width: "100%", height: "100%", objectFit: "cover"}}
                      />
                    )}
                    <div
                      style={{
                        position: "absolute",
                        left: "8px",
                        bottom: "8px",
                        width: "36px",
                        height: "36px",
                        borderRadius: "18px",
                        background: "#2a2a2a",
                        color: "#fff",
                        fontSize: "20px",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                      }}
                    >
                      {index + 1}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      ),
      {
        width: 1200,
        height: 630,
        fonts: [
          {name: "Marcellus", data: MarcellusfontData, style: "normal"},
          ...localizedFonts,
        ],
      },
    );

    // Render eagerly so Satori errors land in this catch rather than failing
    // the response while it streams.
    return respond(await imageResponse.arrayBuffer());
  } catch (error) {
    console.error("[screenshot-fail]", {route: "news", url: request.url, date}, error);
    return new NextResponse("OG render failed", {status: 500});
  }
}
