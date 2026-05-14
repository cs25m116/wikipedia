import { OpenAIService } from './openai.service';
import { buildPersonaSystemPrompt } from '../../utils/promptBuilder';
import { Persona } from '../../models';

export class SummaryService {
  private openai = new OpenAIService();

  async summarize(
    articleText: string,
    articleTitle: string,
    persona: Persona
  ): Promise<string> {
    const context = articleText.slice(0, 6000);
    const system = buildPersonaSystemPrompt(persona, context);

    const { content } = await this.openai.complete(system, [
      {
        role: 'user',
        content: `Please provide a comprehensive summary of the Wikipedia article titled "${articleTitle}". 
Include key concepts, their significance, and any important relationships between ideas.`,
      },
    ]);

    return content;
  }

  async explainSimply(topic: string, persona: Persona): Promise<string> {
    const system = buildPersonaSystemPrompt(persona, '');

    const { content } = await this.openai.complete(system, [
      {
        role: 'user',
        content: `Explain "${topic}" clearly and accurately, tailored to my learning level.`,
      },
    ]);

    return content;
  }
}
