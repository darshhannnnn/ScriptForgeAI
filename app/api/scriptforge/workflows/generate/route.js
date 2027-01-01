import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth-options';
import connectDB from '@/lib/mongodb';
import ScriptWorkflow from '@/lib/models/ScriptWorkflow';
import { createScriptForgeAI } from '@/lib/scriptforge-ai';
import { getUserGeminiKey } from '@/lib/api-key-utils';

export async function POST(req) {
  try {
    const session = await getServerSession(authOptions);
    
    if (!session?.user) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      );
    }

    await connectDB();

    const body = await req.json();
    const { brief, inputs, preGeneratedWorkflow, reasoning: clientReasoning } = body;

    if (!brief) {
      return NextResponse.json(
        { error: 'Brief is required' },
        { status: 400 }
      );
    }

    let savedWorkflow;
    let finalReasoning = '';

    if (preGeneratedWorkflow) {
      // Client pre-generated the workflow using Puter.js
      preGeneratedWorkflow.userId = session.user.id;
      preGeneratedWorkflow.createdAt = new Date();
      preGeneratedWorkflow.updatedAt = new Date();
      savedWorkflow = await ScriptWorkflow.create(preGeneratedWorkflow);
      finalReasoning = clientReasoning || preGeneratedWorkflow.reasoning || 'Workflow generated client-side via Puter.js';
    } else {
      // Get user's personal API key (falls back to env var)
      const apiKey = await getUserGeminiKey(session);
      const scriptForgeAI = createScriptForgeAI(apiKey);

      // Generate workflow using Gemini
      const generated = await scriptForgeAI.generateWorkflow(
        { brief, inputs },
        session.user.id
      );
      savedWorkflow = await ScriptWorkflow.create(generated.workflow);
      finalReasoning = generated.reasoning;
    }

    return NextResponse.json({
      success: true,
      workflow: savedWorkflow,
      reasoning: finalReasoning
    });
  } catch (error) {
    console.error('Error generating workflow:', error);
    return NextResponse.json(
      { error: error.message || 'Failed to generate workflow' },
      { status: 500 }
    );
  }
}
