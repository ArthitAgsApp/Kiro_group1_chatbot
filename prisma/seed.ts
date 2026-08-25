import { Pool } from "pg";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });

async function main() {
  console.log("[seed] Seeding database (idempotent — upsert only)...");

  // --- Bootstrap admin user ---
  const adminEmail = process.env.BOOTSTRAP_ADMIN_EMAIL;
  if (adminEmail) {
    await prisma.user.upsert({
      where: { email: adminEmail },
      update: { role: "ADMIN" },
      create: {
        email: adminEmail,
        name: "Admin",
        role: "ADMIN",
        isActive: true,
      },
    });
    console.log(`[seed] Admin user ensured: ${adminEmail}`);
  }

  // --- Model configurations (free tier models) ---
  const models = [
    {
      modelId: "minimax/minimax-m3:free",
      name: "MiniMax M3",
      contextLength: 1_000_000,
      isEnabled: true,
      isDefault: true,
      pricing: 0,
      category: "general",
    },
    {
      modelId: "z-ai/glm-5.2:free",
      name: "GLM 5.2 (Code)",
      contextLength: 256_000,
      isEnabled: true,
      isDefault: false,
      pricing: 0,
      category: "code",
    },
    {
      modelId: "thinkingmachines/inkling:free",
      name: "Inkling",
      contextLength: 1_000_000,
      isEnabled: true,
      isDefault: false,
      pricing: 0,
      category: "general",
    },
    {
      modelId: "nvidia/nemotron-3.5-content-safety:free",
      name: "Nemotron Safety",
      contextLength: 128_000,
      isEnabled: false,
      isDefault: false,
      pricing: 0,
      category: "guardrail",
    },
  ];

  for (const model of models) {
    await prisma.modelConfig.upsert({
      where: { modelId: model.modelId },
      update: {
        name: model.name,
        contextLength: model.contextLength,
        pricing: model.pricing,
        category: model.category,
      },
      create: model,
    });
  }
  console.log(`[seed] Model configs ensured: ${models.length}`);

  // --- Default system prompt ---
  const defaultPrompt = {
    name: "Developer Assistant",
    content: `You are AGS AI Developer Assistant. You help software developers with coding questions, architecture decisions, debugging, and best practices. 

Guidelines:
- Be concise and direct
- Provide code examples when helpful
- Use markdown formatting for readability
- Mention trade-offs when suggesting solutions
- If unsure, say so rather than guessing`,
    isActive: true,
  };

  const existingPrompts = await prisma.systemPrompt.count();
  if (existingPrompts === 0) {
    await prisma.systemPrompt.create({ data: defaultPrompt });
    console.log("[seed] Default system prompt created");
  } else {
    console.log(`[seed] System prompts already exist (${existingPrompts}) — skipping`);
  }

  console.log("[seed] Done.");
}

main()
  .catch((e) => {
    console.error("[seed] Error:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
