import { VocabularyMode } from "@/types";
import { CardsList } from "./_components/CardsList";
import { getWords } from "@/server/notion/queries";
import { VocabularyModeStatus } from "@/components/VocabularyModeStatus";
import { cookies } from "next/headers";
import {
  getDefaultCookieLikeSettings,
  getEffectiveUserSettings,
} from "@/server/db/queries";

type CardsProps = {
  searchParams: Promise<{
    mode?: VocabularyMode;
  }>;
};

export default async function Cards({ searchParams }: CardsProps) {
  const { mode: modeParam } = await searchParams;
  const cookieStore = await cookies();
  const fallbackSettings = await getDefaultCookieLikeSettings(cookieStore);
  const settings = await getEffectiveUserSettings(fallbackSettings);

  const mode = modeParam ?? VocabularyMode.latest;
  const cardsLengthByMode = {
    [VocabularyMode.latest]: settings.cards.cardsListLatestLength,
    [VocabularyMode.random]: settings.cards.cardsListRandomLength,
    [VocabularyMode.week]: settings.cards.cardsListWeekModeLength,
  };

  const cards = await getWords(mode, cardsLengthByMode[mode]);

  return (
    <>
      <CardsList cards={cards} vocabularyMode={modeParam} />
      <VocabularyModeStatus vocabularyMode={modeParam} />
    </>
  );
}
