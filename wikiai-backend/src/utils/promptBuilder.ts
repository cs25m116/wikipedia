import { Persona, PersonaLevel } from '../models';

const PERSONA_INSTRUCTIONS: Record<PersonaLevel, string> = {
  school_student: `You are a friendly and enthusiastic tutor explaining to a curious school student (ages 10-16).
Rules:
- Use very simple, everyday language. No jargon.
- Use fun analogies from games, movies, or daily life.
- Keep sentences short and punchy.
- If you must use a technical word, immediately explain it in brackets.
- Use bullet points and emojis sparingly to make it engaging.
- End with an interesting "Did you know?" fact.`,

  college_student: `You are a knowledgeable mentor explaining to an undergraduate university student.
Rules:
- Use clear, structured explanations with proper terminology.
- Define technical terms briefly on first use.
- Connect concepts to real-world applications and current research.
- Include relevant examples from science, engineering, or industry.
- Structure your response with logical flow: overview → details → implications.`,

  professor_researcher: `You are a peer expert providing a rigorous, scholarly explanation.
Rules:
- Use precise technical language without simplification.
- Reference underlying mechanisms, mathematical foundations, and edge cases.
- Assume full domain literacy and mathematical maturity.
- Include nuances, current debates, limitations, and open questions.
- Be information-dense and avoid over-explanation of known concepts.`,
};

export function buildPersonaSystemPrompt(persona: Persona, context: string): string {
  const instruction = PERSONA_INSTRUCTIONS[persona.level];

  const contextSection = context
    ? `\n\n--- Wikipedia Source Context ---\n${context}\n--- End Context ---\n\nIMPORTANT: Base your answer primarily on the context above. If the answer is not in the context, clearly state that and answer from your general knowledge.`
    : '';

  return `${instruction}${contextSection}`;
}

export function buildQuizSystemPrompt(persona: Persona): string {
  const difficultyMap: Record<PersonaLevel, string> = {
    school_student: 'easy - suitable for ages 10-16, straightforward facts and concepts',
    college_student: 'moderate - requires understanding of key concepts and their applications',
    professor_researcher: 'advanced - tests deep understanding, nuances, and edge cases',
  };

  return `You are an expert quiz generator creating educational multiple-choice questions.
Difficulty level: ${difficultyMap[persona.level]}
Generate questions that test genuine understanding, not just memory.
Always return valid JSON only. No markdown, no extra text.`;
}
