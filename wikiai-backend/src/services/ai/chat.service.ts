import { OpenAIService } from '../ai/openai.service';
import { RagPipelineService } from '../rag/pipeline.service';
import { buildPersonaSystemPrompt } from '../../utils/promptBuilder';
import { Persona, ChatSession, ChatMessage } from '../../models';
import { ApiError } from '../../utils/apiError';
import { ChatMessageModel, ChatSessionModel } from '../../models/mongo';

export class ChatService {
  private openai = new OpenAIService();
  private rag = new RagPipelineService();

  async createSession(
    userId: string,
    topic?: string,
    title?: string
  ): Promise<ChatSession> {
    const session = await ChatSessionModel.create({
      userId,
      topic: topic ?? null,
      title: title ?? null,
    });
    return this.mapSession(session);
  }

  async getSessions(userId: string): Promise<ChatSession[]> {
    const sessions = await ChatSessionModel.find({ userId })
      .sort({ updatedAt: -1 })
      .limit(20);
    return sessions.map(this.mapSession);
  }

  async getSession(sessionId: string, userId: string): Promise<{
    session: ChatSession;
    messages: ChatMessage[];
  }> {
    const session = await ChatSessionModel.findOne({ _id: sessionId, userId });
    if (!session) throw new ApiError(404, 'SESSION_NOT_FOUND', 'Chat session not found');

    const messages = await ChatMessageModel.find({ sessionId }).sort({ createdAt: 1 });

    return {
      session: this.mapSession(session),
      messages: messages.map(this.mapMessage),
    };
  }

  async sendMessage(
    sessionId: string,
    userId: string,
    userContent: string,
    persona: Persona
  ): Promise<ChatMessage> {
    // Verify session ownership
    const session = await ChatSessionModel.findOne({ _id: sessionId, userId });
    if (!session) throw new ApiError(404, 'SESSION_NOT_FOUND', 'Chat session not found');

    // Save user message
    await ChatMessageModel.create({
      sessionId,
      role: 'user',
      content: userContent,
    });

    // Fetch last 6 messages for context
    const history = await ChatMessageModel.find({ sessionId })
      .sort({ createdAt: -1 })
      .limit(6)
      .select({ role: 1, content: 1 })
      .lean();
    const chatHistory = history
      .reverse()
      .map((message) => ({ role: message.role, content: message.content }));

    // RAG: retrieve relevant Wikipedia content
    let aiResponse: string;
    let tokensUsed = 0;

    try {
      const result = await this.rag.queryAndGenerate(
        userContent,
        persona,
        chatHistory,
        session.topic
      );
      aiResponse = result.content;
      tokensUsed = result.tokensUsed;
    } catch {
      // Fallback: answer without RAG context
      const system = buildPersonaSystemPrompt(persona, '');
      const { content, tokensUsed: t } = await this.openai.complete(system, chatHistory.concat([
        { role: 'user', content: userContent },
      ]));
      aiResponse = content;
      tokensUsed = t;
    }

    // Save assistant message
    const assistantMessage = await ChatMessageModel.create({
      sessionId,
      role: 'assistant',
      content: aiResponse,
      tokensUsed,
    });

    // Update session timestamp
    await ChatSessionModel.updateOne({ _id: sessionId }, { updatedAt: new Date() });

    return this.mapMessage(assistantMessage);
  }

  private mapSession(row: any): ChatSession {
    return {
      id: row.id,
      userId: String(row.userId),
      topic: row.topic,
      title: row.title,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    };
  }

  private mapMessage(row: any): ChatMessage {
    return {
      id: row.id,
      sessionId: String(row.sessionId),
      role: row.role,
      content: row.content,
      tokensUsed: row.tokensUsed,
      metadata: row.metadata,
      createdAt: row.createdAt,
    };
  }
}
