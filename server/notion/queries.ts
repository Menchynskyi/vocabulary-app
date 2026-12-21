"use server";

import {
  cardsListLatestLengthCookie,
  cardsListRandomLengthCookie,
  cardsListWeekModeLengthCookie,
  defaultCardsListLatestLength,
  defaultCardsListRandomLength,
  defaultCardsListWeekModeLength,
} from "@/constants/cards";
import notionClient from ".";
import {
  generateFilter,
  generateRandomWords,
  generateSorts,
  isVocabularyPage,
  notionPageIdSchema,
  notionVocabularyDatabaseId,
  parseWordResponse,
  updateWordSchema,
} from "./utils";
import {
  PageObjectResponse,
  UpdatePageParameters,
} from "@notionhq/client/build/src/api-endpoints";
import { cookies } from "next/headers";
import { EditWordData, VocabularyMode } from "@/types";
import { auth, clerkClient } from "@clerk/nextjs/server";
import { revalidatePath } from "next/cache";

async function getNumberOfWords(
  mode: VocabularyMode | undefined,
  listLengthOverride?: number,
): Promise<number> {
  if (listLengthOverride !== undefined) return listLengthOverride;

  const cookieStore = await cookies();
  const cardsLengthLatestMode = Number(cookieStore.get(cardsListLatestLengthCookie)?.value);
  const cardsLengthRandomMode = Number(cookieStore.get(cardsListRandomLengthCookie)?.value);
  const cardsLengthWeekMode = Number(
    cookieStore.get(cardsListWeekModeLengthCookie)?.value,
  );

  if (mode === "latest") {
    return !isNaN(cardsLengthLatestMode)
      ? cardsLengthLatestMode
      : defaultCardsListLatestLength;
  }

  if (mode === "week") {
    return !isNaN(cardsLengthWeekMode)
      ? cardsLengthWeekMode
      : defaultCardsListWeekModeLength;
  }

  return !isNaN(cardsLengthRandomMode) ? cardsLengthRandomMode : defaultCardsListRandomLength;
}

function filterValidWords(results: PageObjectResponse[]) {
  return results
    .map(parseWordResponse)
    .filter(
      (word) =>
        word.word && (word.translation || word.meaning || word.example),
    );
}

export async function getWords(
  mode = VocabularyMode.latest,
  listLengthOverride?: number,
) {
  const numberOfWords = await getNumberOfWords(mode, listLengthOverride);

  if (mode === "latest") {
    const response = await notionClient.dataSources.query({
      data_source_id: notionVocabularyDatabaseId,
      page_size: numberOfWords,
      sorts: [{ property: "Created date", direction: "descending" }],
    });
  
    return filterValidWords(response.results as PageObjectResponse[]).map(
      (word, index) => ({ ...word, id: index + 1 }),
    );
  }  

  const sevenDaysAgo = new Date();
  sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
  const isWeekMode = mode === "week";

  const weekFilter = {
    property: "Created date" as const,
    date: { on_or_after: sevenDaysAgo.toISOString() },
  };

  let response = await notionClient.dataSources.query({
    data_source_id: notionVocabularyDatabaseId,
    filter: isWeekMode
      ? { and: [weekFilter, { or: generateFilter() }] }
      : { or: generateFilter() },
    sorts: generateSorts(),
  });

  // Fallback: relax the filter if not enough results
  if (response.results.length < numberOfWords) {
    response = await notionClient.dataSources.query({
      data_source_id: notionVocabularyDatabaseId,
      filter: isWeekMode ? weekFilter : undefined,
      sorts: generateSorts(),
    });
  }

  return generateRandomWords(
    filterValidWords(response.results as PageObjectResponse[]),
    numberOfWords,
  );
}

export async function getLatestWord(nextCursor?: string) {
  const response = await notionClient.dataSources.query({
    data_source_id: notionVocabularyDatabaseId,
    page_size: 1,
    start_cursor: nextCursor,
    sorts: [{ property: "Created date", direction: "descending" }],
  });

  const word = parseWordResponse(response.results[0] as PageObjectResponse);
  return { word, nextCursor: response.next_cursor };
}

export async function getWordById(id: string) {
  const response = (await notionClient.pages.retrieve({
    page_id: notionPageIdSchema.parse(id),
  })) as PageObjectResponse;

  if (!isVocabularyPage(response)) throw new Error("Word not found");

  return parseWordResponse(response);
}

export async function updateWord(
  id: string,
  input: Partial<Omit<EditWordData, "notionId">>,
) {
  const user = await auth();
  if (!user.userId) throw new Error("Unauthorized");

  const client = await clerkClient();
  const fullUserData = await client.users.getUser(user.userId);
  if (!fullUserData.privateMetadata?.canEdit)
    throw new Error("No permissions to edit cards");

  const pageId = notionPageIdSchema.parse(id);
  const data = updateWordSchema.parse(input);
  const properties: UpdatePageParameters["properties"] = {};

  if (data.word !== undefined)
    properties["Word"] = { title: [{ text: { content: data.word } }] };
  if (data.translation !== undefined)
    properties["Translation"] = { rich_text: [{ text: { content: data.translation } }] };
  if (data.meaning !== undefined)
    properties["Meaning"] = { rich_text: [{ text: { content: data.meaning } }] };
  if (data.example !== undefined)
    properties["Example"] = { rich_text: [{ text: { content: data.example } }] };

  await notionClient.pages.update({ page_id: pageId, properties });

  revalidatePath("/");
  revalidatePath(`/edit-card/${pageId}`);
  return true;
}
