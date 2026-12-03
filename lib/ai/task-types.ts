export type AITaskType =
  | "explain_error"
  | "explain_code"
  | "debug_steps"
  | "explain_concept"
  | "improve_git"
  | "generate_pr"
  | "general_query"
  | "analyze_screenshot";

export const SUPPORTED_TASK_TYPES: { type: AITaskType; label: string; description: string }[] = [
  {
    type: "explain_error",
    label: "Explain Error",
    description: "Analyze stack traces, runtime exceptions, and compiler errors",
  },
  {
    type: "explain_code",
    label: "Explain Code",
    description: "Break down functions, algorithms, or complex files",
  },
  {
    type: "debug_steps",
    label: "Debug Steps",
    description: "Get structured hypotheses, logging tips, and troubleshooting steps",
  },
  {
    type: "explain_concept",
    label: "Explain Concept",
    description: "Clear architectural or language concepts with code examples",
  },
  {
    type: "improve_git",
    label: "Improve Git",
    description: "Refine commit messages and branch names to Conventional Commits",
  },
  {
    type: "generate_pr",
    label: "Generate PR",
    description: "Produce comprehensive Pull Request descriptions from ticket notes",
  },
  {
    type: "general_query",
    label: "General Query",
    description: "Ask any software engineering or development question",
  },
  {
    type: "analyze_screenshot",
    label: "Analyze Screenshot",
    description: "Extract tasks from ticket screenshots and convert to actionable todos",
  },
];
