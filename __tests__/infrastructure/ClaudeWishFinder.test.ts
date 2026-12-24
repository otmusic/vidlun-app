import { APIConnectionError, APIConnectionTimeoutError } from '@anthropic-ai/sdk';

import {
  AnalysisRefusedError,
  AnalyzerUnreachableError,
  UnreadableAnalysisError,
} from '@/domain/errors/AnalysisErrors';
import { REFLECTION_MODEL } from '@/infrastructure/analysis/claudeModels';
import { ClaudeWishFinder } from '@/infrastructure/analysis/ClaudeWishFinder';
import { FakeWishFinder } from '@/infrastructure/analysis/FakeWishFinder';
import { quotedIn } from '@/domain/entities/LetterWish';
import { FakeMessagesClient, textReply } from './fakes';

const LETTER = 'I want to finish the renovation.';

function answering(answer: unknown): FakeMessagesClient {
  return new FakeMessagesClient(textReply(JSON.stringify(answer)));
}

describe('ClaudeWishFinder', () => {
  it('sends the letter alone, to the model that reads the entries', async () => {
    const client = answering({ wishes: [{ wish: 'Finish the renovation', quote: 'finish the renovation' }] });

    expect(await new ClaudeWishFinder(client).find(LETTER)).toEqual([
      { text: 'Finish the renovation', quote: 'finish the renovation' },
    ]);
    expect(client.requests).toHaveLength(1);
    expect(client.requests[0]).toMatchObject({
      model: REFLECTION_MODEL,
      messages: [{ role: 'user', content: LETTER }],
    });
  });

  it('takes no wishes for an answer', async () => {
    expect(await new ClaudeWishFinder(answering({ wishes: [] })).find(LETTER)).toEqual([]);
  });

  it('says so when the model declines to read', async () => {
    const client = new FakeMessagesClient({ stop_reason: 'refusal', content: [] });

    await expect(new ClaudeWishFinder(client).find(LETTER)).rejects.toBeInstanceOf(AnalysisRefusedError);
  });

  it.each([
    ['not JSON', textReply('wishes: none')],
    ['cut off halfway', textReply('{"wishes": [{"wish": "Finish')],
    ['no list', textReply('{"wish": "Finish"}')],
    ['a wish without its quote', textReply('{"wishes": [{"wish": "Finish"}]}')],
  ])('refuses an answer that is %s', async (_label, reply) => {
    await expect(new ClaudeWishFinder(new FakeMessagesClient(reply)).find(LETTER)).rejects.toBeInstanceOf(
      UnreadableAnalysisError,
    );
  });

  it('tells a missing connection, a timeout included, from any other failure', async () => {
    const failing = (error: Error): ClaudeWishFinder =>
      new ClaudeWishFinder({ create: () => Promise.reject(error) });

    await expect(failing(new APIConnectionError({ message: 'offline' })).find(LETTER)).rejects.toBeInstanceOf(
      AnalyzerUnreachableError,
    );
    await expect(failing(new APIConnectionTimeoutError()).find(LETTER)).rejects.toBeInstanceOf(
      AnalyzerUnreachableError,
    );
    await expect(failing(new UnreadableAnalysisError('else')).find(LETTER)).rejects.toBeInstanceOf(
      UnreadableAnalysisError,
    );
  });
});

describe('FakeWishFinder', () => {
  it('makes wishes out of the letter\'s own sentences, so they are quoted as real ones are', async () => {
    const letter = 'Hi. I want to finish the renovation this year. Then rest!';
    const found = await new FakeWishFinder(0).find(letter);

    expect(found.map((wish) => wish.text)).toEqual(['Hi', 'I want to finish', 'Then rest']);
    expect(found.every((wish) => quotedIn(letter, wish.quote) === wish.quote)).toBe(true);
  });
});
