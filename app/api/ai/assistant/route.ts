import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { callGemini, redactSecrets, AIAssistantRequest } from "@/lib/ai/gemini";
import { isRateLimited } from "@/lib/ai/rate-limit";
import { logActivity } from "@/lib/activity/logger";

export async function POST(req: Request) {
  try {
    // 1. Authenticate user server-side via Supabase SSR
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: "Unauthorized. You must be signed in to use the AI Assistant." },
        { status: 401 }
      );
    }

    // 2. Parse and validate request body
    const body: AIAssistantRequest = await req.json().catch(() => null);
    if (!body || typeof body.prompt !== "string" || !body.prompt) {
      return NextResponse.json(
        { error: "Invalid request payload. 'prompt' is required." },
        { status: 400 }
      );
    }

    if (await isRateLimited(supabase, user.id, "ai.assistant_used", 20)) {
      return NextResponse.json({ error: "Too many requests. Please wait a minute." }, { status: 429 });
    }
    await logActivity({ action: "ai.assistant_used", entityType: "ai", description: "Used the AI assistant" });

    const taskType = body.taskType || "general_query";

    // 3. Retrieve user's configured AI response style if not explicitly overridden
    let responseStyle = body.responseStyle;
    if (!responseStyle) {
      const { data: userSettings } = await supabase
        .from("user_settings")
        .select("response_style")
        .eq("user_id", user.id)
        .maybeSingle();

      if (userSettings?.response_style) {
        responseStyle = userSettings.response_style;
      }
    }

    // 4. Call server-side Gemini service with preferred style
    const result = await callGemini({
      taskType,
      prompt: body.prompt,
      contextCode: body.contextCode,
      responseStyle,
      history: body.history,
    });

    return NextResponse.json(result);
  } catch (err: unknown) {
    const sanitized = redactSecrets(err instanceof Error ? err.message : "Failed to process AI assistant request.");
    console.error("AI Assistant API Error:", sanitized);
    // Only our own Gemini/config errors are safe to show; internal errors (TypeError etc.) stay generic.
    const safe = err instanceof Error && err.constructor === Error;
    return NextResponse.json({ error: safe ? sanitized : "Failed to process AI assistant request." }, { status: 500 });
  }
}
