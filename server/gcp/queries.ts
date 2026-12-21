"use server";

import {
  VoiceName,
  defaultVoiceOption,
  voiceOptions,
} from "@/constants/voice";
import textToSpeechClient from ".";
import { cookies } from "next/headers";
import { unstable_cache } from "next/cache";
import { getWordById } from "@/server/notion/queries";
import {
  getDefaultCookieLikeSettings,
  getEffectiveUserSettings,
} from "@/server/db/queries";

const maxSpeechLength = 200;

// Cached per word and voice, so replaying a word never triggers a new paid request.
const synthesizeWord = unstable_cache(
  async (text: string, languageCode: string, name: string) => {
    const [response] = await textToSpeechClient.synthesizeSpeech({
      audioConfig: {
        audioEncoding: "LINEAR16",
        pitch: 0,
        speakingRate: 1,
      },
      voice: {
        languageCode,
        name,
      },
      input: {
        text,
      },
    });

    if (!response.audioContent) throw new Error("No audio content");

    return Buffer.from(response.audioContent as Uint8Array).toString("base64");
  },
  ["synthesized-word"],
);

// This action is public, so it takes a word id instead of text: callers can
// only synthesize words that exist in the vocabulary.
export async function getSynthesizedSpeech(notionId: string) {
  const cookieStore = await cookies();
  const fallbackSettings = await getDefaultCookieLikeSettings(cookieStore);
  const settings = await getEffectiveUserSettings(fallbackSettings);
  const voiceName = settings.global.voiceName as VoiceName;

  const { languageCode, name } =
    voiceOptions.find((item) => item.name === voiceName) || defaultVoiceOption;
  try {
    const { word } = await getWordById(notionId);
    if (!word || word.length > maxSpeechLength) {
      throw new Error("Word can not be synthesized");
    }

    const audio = await synthesizeWord(word, languageCode, name);
    return new Uint8Array(Buffer.from(audio, "base64"));
  } catch (error) {
    console.error(error);
  }
}
