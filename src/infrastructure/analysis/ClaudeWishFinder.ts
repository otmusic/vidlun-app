import { APIConnectionError } from '@anthropic-ai/sdk';
import type Anthropic from '@anthropic-ai/sdk';

import { LETTER_WISHES_MAX } from '../../domain/entities/LetterWish';
import {
  AnalysisRefusedError,
  AnalyzerUnreachableError,
  UnreadableAnalysisError,
} from '../../domain/errors/AnalysisErrors';
import type { FoundWish, IWishFinder } from '../../domain/ports/IWishFinder';
import { readText, REFLECTION_MODEL, type MessagesClient } from './claudeModels';

/** Five short titles and the words they come from. */
const MAX_TOKENS = 1024;

const RESPONSE_SCHEMA = {
  type: 'object',
  properties: {
    wishes: {
      type: 'array',
      items: {
        type: 'object',
        properties: { wish: { type: 'string' }, quote: { type: 'string' } },
        required: ['wish', 'quote'],
        additionalProperties: false,
      },
    },
  },
  required: ['wishes'],
  additionalProperties: false,
} as const;

const PROMPT = `You read a letter a person once wrote or said to their future self. Its day has come and they have just opened it. You list what they wished for in it, so the app can ask them about each wish: did it come true?

The letter is often in Ukrainian or Russian, sometimes both in one sentence. If it was said aloud, it comes from speech recognition: a word may be misheard and the punctuation is a guess.

What is a wish here: something the person wanted, hoped for, planned or promised themselves for their own life, and can now say whether it came true. To finish, start, stop, learn, change, have or see something, to go somewhere, to be more or less of something. A hope said to the future self counts too: "I hope you have moved by now" is the wish to move.

What is not, and is left out:
- What is only told: how things are, what happened, what the person likes, thanks, greetings, advice, kind words, jokes.
- A question with no hope in it: "where do you live now?"
- A wish too vague to ask about: "let everything be fine".
- A wish about whether someone else lives, gets well or comes back, and a wish about the world, such as the end of a war. The person knows how it ended, and being asked can only hurt.
- Anything the letter does not say. Do not guess what someone like this would want.
If the letter speaks of not wanting to live or of hurting oneself, return an empty list.

An empty list is a correct and common answer. One question about something the person never wished for makes every other question look made up.

A wish said twice is one wish. At most ${String(LETTER_WISHES_MAX)}, in the order of the letter; when there are more, those the person gave the most words to.

For each wish:

wish: the wish alone, two to six words, as a title: a capital letter first, no full stop, beginning with a verb in the infinitive wherever the language has one. "Finish the renovation", "See Mom more often", "Worry less". Keep the language it was said in and the person's own words, changed only as far as this form needs. Names and places stay as they were said. Never larger, smaller or nicer than it was said. Where a word would tell whether the person is a man or a woman, use the form the letter uses; where the letter does not show it, choose words that do not tell.

quote: the words of the letter this wish comes from, copied exactly, letter for letter, mistakes included. One unbroken stretch, the shortest that says the wish, at most fifteen words. No quotation marks and no ellipsis of your own.`;

/**
 * Reads a letter's wishes with the model that reads the entries. The request
 * has the entries' shape as well, which is the one the proxy lets through.
 */
export class ClaudeWishFinder implements IWishFinder {
  constructor(private readonly messages: MessagesClient) {}

  async find(letter: string): Promise<readonly FoundWish[]> {
    const message = await this.ask(letter);

    if (message.stop_reason === 'refusal') {
      throw new AnalysisRefusedError(message.stop_details?.explanation ?? 'no reason given');
    }

    return parseWishes(readText(message));
  }

  private async ask(letter: string): Promise<Anthropic.Message> {
    try {
      return await this.messages.create({
        model: REFLECTION_MODEL,
        max_tokens: MAX_TOKENS,
        system: PROMPT,
        output_config: { format: { type: 'json_schema', schema: RESPONSE_SCHEMA } },
        messages: [{ role: 'user', content: letter }],
      });
    } catch (error) {
      // A timeout is one of these too.
      if (error instanceof APIConnectionError) {
        throw new AnalyzerUnreachableError(error.message);
      }

      throw error;
    }
  }
}

function parseWishes(raw: string): readonly FoundWish[] {
  let parsed: unknown;

  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new UnreadableAnalysisError('the response was not JSON');
  }

  const wishes = typeof parsed === 'object' && parsed !== null ? (parsed as Record<string, unknown>)['wishes'] : null;

  if (!Array.isArray(wishes)) {
    throw new UnreadableAnalysisError('"wishes" was not an array');
  }

  return wishes.map((each: unknown) => {
    const record = typeof each === 'object' && each !== null ? (each as Record<string, unknown>) : {};
    const { wish, quote } = record;

    if (typeof wish !== 'string' || typeof quote !== 'string') {
      throw new UnreadableAnalysisError('a wish was not a title and a quote');
    }

    return { text: wish, quote };
  });
}
