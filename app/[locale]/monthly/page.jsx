import {notFound, redirect} from "next/navigation";
import {DEFAULT_LOCALE} from "@/app/locales";
import {localizePath} from "@/app/utils/hreflang";
import {editionLocales, editionPath, getAllEditionKeys} from "@/components/monthly/data/editions";

export default async function MonthlyIndex({params}) {
  const {locale} = await params;
  const latest = (await getAllEditionKeys()).at(-1);
  if (!latest) notFound();
  const language = editionLocales(latest).includes(locale) ? locale : DEFAULT_LOCALE;
  redirect(localizePath(language, editionPath(latest)));
}
