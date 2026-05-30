import DrawArena from "@/components/DrawArena";
import { generateDrawingPrompt } from "@/lib/prompt-generator";
import { promptFromText } from "@/lib/prompts";

export const dynamic = "force-dynamic";

export default async function PlayPage({
  searchParams,
}: {
  searchParams?: Promise<{ prompt?: string; promptId?: string }>;
}) {
  const params = searchParams ? await searchParams : {};
  const prompt = params.prompt
    ? promptFromText(params.prompt, params.promptId ?? "ai-next")
    : await generateDrawingPrompt();
  return (
    <DrawArena pool={[prompt]} initialIndex={0} lotNo="04" />
  );
}
