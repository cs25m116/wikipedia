import { WikipediaService } from '../wikipedia/wikipedia.service';
import { ChunkerService } from '../wikipedia/chunker.service';
import { EmbeddingService } from './embedding.service';
import { RetrievalService } from './retrieval.service';
import { OpenAIService } from '../ai/openai.service';
import { buildPersonaSystemPrompt } from '../../utils/promptBuilder';
import { Persona } from '../../models';
import { logger } from '../../utils/logger';

export class RagPipelineService {
  private wikipedia = new WikipediaService();
  private chunker = new ChunkerService();
  private embedding = new EmbeddingService();
  private retrieval = new RetrievalService();
  private openai = new OpenAIService();

  /**
   * Fetch, chunk, embed, and store a Wikipedia article.
   * Skips if article is already indexed.
   */
  async ingestArticle(articleTitle: string): Promise<{ articleId: string }> {
    const article = await this.wikipedia.fetchArticle(articleTitle);

    const alreadyIndexed = await this.embedding.isArticleIndexed(article.id);
    if (alreadyIndexed) {
      logger.debug(`Article already indexed: ${article.title}`);
      return { articleId: article.id };
    }

    const chunks = this.chunker.chunk(article.text, 500, 50);
    logger.info(`Indexing "${article.title}": ${chunks.length} chunks`);

    for (let i = 0; i < chunks.length; i++) {
      const vector = await this.embedding.embed(chunks[i]);
      await this.embedding.storeChunk({
        articleId: article.id,
        articleTitle: article.title,
        chunkIndex: i,
        chunkText: chunks[i],
        embedding: vector,
      });
    }

    return { articleId: article.id };
  }

  /**
   * Given a user query + persona, retrieve relevant chunks and generate a response.
   */
  async queryAndGenerate(
    userQuery: string,
    persona: Persona,
    chatHistory: Array<{ role: string; content: string }>,
    topicHint?: string | null
  ): Promise<{ content: string; tokensUsed: number }> {
    // Embed the query
    const queryVector = await this.embedding.embed(userQuery);

    // Retrieve top-5 most relevant chunks
    const chunks = await this.retrieval.similaritySearch(queryVector, 5);

    if (chunks.length === 0) {
      // No chunks found — answer from LLM knowledge only
      const system = buildPersonaSystemPrompt(persona, '');
      return this.openai.complete(system, [
        ...chatHistory.slice(-6),
        { role: 'user', content: userQuery },
      ]);
    }

    const context = chunks
      .filter((c) => c.similarity > 0.75) // Only use high-confidence chunks
      .map((c) => `[From: ${c.articleTitle}]\n${c.chunkText}`)
      .join('\n\n---\n\n');

    const system = buildPersonaSystemPrompt(persona, context);

    const messages = [
      ...chatHistory.slice(-6),
      { role: 'user', content: userQuery },
    ];

    return this.openai.complete(system, messages);
  }
}
