import type { NextConfig } from "next";

const config: NextConfig = {
  // Prompt, module, template and eval files are read from disk at runtime,
  // so make sure Vercel ships them with the serverless functions.
  outputFileTracingIncludes: {
    "/api/**/*": ["./prompts/**/*", "./modules/**/*", "./templates/**/*", "./evals/**/*"],
  },
  serverExternalPackages: ["@anthropic-ai/sdk"],
};

export default config;
