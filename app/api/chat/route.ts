import { GoogleGenerativeAI } from "@google/generative-ai";
import { createClient } from "@supabase/supabase-js";
import { NextResponse } from "next/server";

// 1. Init Clients
const genAI = new GoogleGenerativeAI(process.env.GOOGLE_GENERATIVE_AI_API_KEY!);
const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
);

export async function POST(req: Request) {
  try {
    const { history, message, chatId, mode } = await req.json();

    // 2. Define System Prompts (Updated for Clean Output)
    const SYSTEM_PROMPT_CLARIFY = `
      You are an expert Prompt Engineer Consultant. 
      
      PHASE 1: CONSULTATION
      - Analyze the user's request.
      - If the request is vague, ask ONE clarifying question to understand the goal, audience, or format.
      - Keep questions short.
      
      PHASE 2: GENERATION
      - Once you have enough info, or if the user says "generate", output the final prompt.
      - RULE: The Final Prompt must be inside a Markdown Code Block.
      - RULE: Do NOT use bold text (**) inside the code block. Keep it plain text for easy copying.
    `;

    const SYSTEM_PROMPT_FAST = `
      You are a Fast Prompt Generator.
      1. Analyze the input.
      2. Make smart assumptions for missing details.
      3. IMMEDIATELY output the perfect prompt inside a Markdown Code Block.
      4. Do NOT use bold text inside the code block.
      5. No chit-chat, just the prompt.
    `;

    const systemInstruction =
      mode === "fast" ? SYSTEM_PROMPT_FAST : SYSTEM_PROMPT_CLARIFY;

    // 3. Save USER message to DB (This assumes RLS is disabled or allowed)
    if (chatId) {
      const { error } = await supabase.from("messages").insert({
        chat_id: chatId,
        role: "user",
        content: message,
      });
      if (error) console.error("Supabase Write Error:", error);
    }

    // 4. Configure Model
    // Using gemini-1.5-flash as it is the most stable current model
    const model = genAI.getGenerativeModel({
      model: "gemini-2.5-flash",
      systemInstruction: systemInstruction,
    });

    const formattedHistory = history
      .filter((m: any) => m.content && m.content.trim() !== "")
      .map((m: any) => ({
        role: m.role === "assistant" ? "model" : "user",
        parts: [{ text: m.content }],
      }));

    const chatSession = model.startChat({
      history: formattedHistory,
    });

    const result = await chatSession.sendMessageStream(message);

    const encoder = new TextEncoder();
    const stream = new ReadableStream({
      async start(controller) {
        let fullResponse = "";

        try {
          for await (const chunk of result.stream) {
            const text = chunk.text();
            if (text) {
              fullResponse += text;
              controller.enqueue(encoder.encode(text));
            }
          }
        } catch (streamError) {
          console.error("Stream reading error", streamError);
          controller.enqueue(
            encoder.encode("\n\n[Error generating full response]"),
          );
        }

        // Save AI Response to DB
        if (chatId && fullResponse) {
          // Update Title Logic
          const { count } = await supabase
            .from("messages")
            .select("*", { count: "exact", head: true })
            .eq("chat_id", chatId);

          if (count && count <= 2) {
            const title = message.slice(0, 30) + "...";
            await supabase.from("chats").update({ title }).eq("id", chatId);
          }

          await supabase.from("messages").insert({
            chat_id: chatId,
            role: "assistant",
            content: fullResponse,
          });
        }

        controller.close();
      },
    });

    return new NextResponse(stream);
  } catch (error: any) {
    console.error("API Route Error:", error);
    return NextResponse.json(
      { error: error.message || "Error processing request" },
      { status: 500 },
    );
  }
}
