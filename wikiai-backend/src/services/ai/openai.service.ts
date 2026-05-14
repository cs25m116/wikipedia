import { OllamaService } from "./ollama.service";
import { env } from "../../config/environment";
import { logger } from "../../utils/logger";

interface ChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export class OpenAIService {
  private ollama = new OllamaService();

  async complete(
    systemPrompt: string,
    messages: Array<{ role: string; content: string }>,
    maxTokens = 1500,
  ): Promise<{ content: string; tokensUsed: number }> {
    return this.ollama.complete(systemPrompt, messages, maxTokens);
  }

  async embed(text: string): Promise<number[]> {
    return this.ollama.embed(text);
  }
}
