import { VocabularyMode } from "@/types";
import { getWords } from "@/server/notion/queries";
import { cookies } from "next/headers";
import { MatchUpGame } from "./_components/MatchUpGame";
import { VocabularyModeStatus } from "@/components/VocabularyModeStatus";
import {
  getDefaultCookieLikeSettings,
  getEffectiveUserSettings,
} from "@/server/db/queries";

type MatchUpPageProps = {
  searchParams: Promise<{
    mode?: VocabularyMode;
  }>;
};

export default async function MatchUpPage({ searchParams }: MatchUpPageProps) {
  const { mode } = await searchParams;
  const cookieStore = await cookies();
  const fallbackSettings = await getDefaultCookieLikeSettings(cookieStore);
  const settings = await getEffectiveUserSettings(fallbackSettings);
  const lives = settings["match-up"].matchUpLives;
  const wordsCount = settings["match-up"].matchUpWordsCount;

  const words = await getWords(mode, wordsCount);

  return (
    <>
      <MatchUpGame words={words} initialLives={lives} />
      <VocabularyModeStatus vocabularyMode={mode} />
    </>
  );
}
