import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth-options';
import { getUserGeminiKey } from '@/lib/api-key-utils';
import connectDB from '@/lib/mongodb';
import ScriptWorkflow from '@/lib/models/ScriptWorkflow';
import { AGENT_DEFINITIONS } from '@/lib/agents/definitions';
import { getAgentPrompt } from '@/lib/agents/prompt-builder';
import { updateGraph } from '@/lib/agents/story-knowledge-graph';
// Use unified executor with AI SDK (has built-in retry, timeout, crash prevention)
import { executeAgent } from '@/lib/agents/unified-executor';

/**
 * Deep clone helper for safely modifying nested objects
 */
function deepClone(obj) {
  return JSON.parse(JSON.stringify(obj));
}

/**
 * Persist workflow fields atomically to avoid stale-document VersionError collisions.
 */
async function persistWorkflow(workflowId, fields) {
  const result = await ScriptWorkflow.updateOne(
    { _id: workflowId },
    { $set: fields }
  );

  if (!result.matchedCount) {
    throw new Error('Workflow not found while persisting updates');
  }
}

/**
 * Persist a single node's data using positional operator to avoid rewriting
 * the full nodes array during concurrent agent execution.
 */
async function persistNodeData(workflowId, nodeId, nodeData, extraFields = {}) {
  const result = await ScriptWorkflow.updateOne(
    { _id: workflowId, 'nodes.id': nodeId },
    {
      $set: {
        'nodes.$.data': nodeData,
        ...extraFields,
      },
    }
  );

  if (!result.matchedCount) {
    throw new Error(`Workflow node not found while persisting updates: ${nodeId}`);
  }
}

/**
 * Execute a single agent within a workflow
 */
async function executeSingleAgent(workflow, nodeId, agentType, customPrompt = null, apiKey = null) {
  try {
    // Deep clone nodes to ensure Mongoose detects changes
    let nodesClone = deepClone(workflow.nodes);
    const nodeIndex = nodesClone.findIndex(n => n.id === nodeId);

    if (nodeIndex === -1) {
      return NextResponse.json(
        { error: 'Node not found in workflow' },
        { status: 404 }
      );
    }

    const node = nodesClone[nodeIndex];

    // Build context from workflow and any previously executed agents
    let agentContext = {
      storyBrief: workflow.brief || '',
      manuscript: workflow.inputs?.manuscript || workflow.inputs?.fullText || '',
      previousResults: {},
      customPrompt: customPrompt || node.data.customPrompt || null,
      workflowId: workflow._id.toString(),
      apiKey: apiKey || undefined,
    };

    // Collect results from previously executed agents
    for (const n of nodesClone) {
      if (n.id !== nodeId && n.data.result) {
        agentContext.previousResults[n.data.agentType] = n.data.result;

        // Restore context from previous results
        if (n.data.agentType === 'story-intelligence') {
          agentContext.storyContext = n.data.result;
        } else if (n.data.agentType === 'knowledge-graph') {
          agentContext.knowledgeGraph = n.data.result;
        } else if (n.data.agentType === 'temporal-reasoning') {
          agentContext.timeline = n.data.result;
        } else if (n.data.agentType === 'continuity-validator') {
          agentContext.continuityReport = n.data.result;
        } else if (n.data.agentType === 'creative-coauthor') {
          agentContext.suggestions = n.data.result;
        } else if (n.data.agentType === 'intelligent-recall') {
          agentContext.memoryBank = n.data.result;
        }
      }
    }

    // Update node status to running and store custom prompt if provided
    node.data.status = 'running';
    if (customPrompt) {
      node.data.customPrompt = customPrompt;
    }

    // Persist only the targeted node atomically to avoid version conflicts
    await persistNodeData(workflow._id, nodeId, node.data);
    console.log(`Saved workflow with node ${nodeId} status: running`);

    // Execute the agent
    const effectiveAgentType = agentType || node.data.agentType;
    console.log(`Executing single agent: ${effectiveAgentType}`);

    const { result, updatedContext } = await executeAgent(effectiveAgentType, agentContext);

    // Reload latest nodes from DB to avoid overwriting concurrent updates
    const latestNodesWorkflow = await ScriptWorkflow.findById(workflow._id)
      .select('nodes analysisContext')
      .lean();
    nodesClone = deepClone(latestNodesWorkflow?.nodes || []);
    const updatedNode = nodesClone.find(n => n.id === nodeId);
    if (updatedNode) {
      updatedNode.data.status = 'success';
      updatedNode.data.result = result;
      updatedNode.data.output = formatAgentOutput(effectiveAgentType, result);
      updatedNode.data.error = null; // Clear any previous error
      updatedNode.data.input = {
        storyBrief: agentContext.storyBrief?.substring(0, 500) + '...',
        hasManuscript: !!agentContext.manuscript,
        previousAgents: Object.keys(agentContext.previousResults)
      };
    }

    // Merge with latest context from DB to avoid overwriting concurrent updates
    const newAnalysisContext = {
      ...(latestNodesWorkflow?.analysisContext || {}),
      ...updatedContext
    };

    await persistNodeData(workflow._id, nodeId, updatedNode?.data || node.data, {
      analysisContext: newAnalysisContext,
    });
    console.log(`Saved workflow with node ${nodeId} status: success, result keys:`, result ? Object.keys(result) : 'null');

    // Convert to plain object for response - use updatedNode which has the result
    const nodeDataResponse = {
      ...updatedNode.data,
      status: 'success',
      result: result,
      output: formatAgentOutput(effectiveAgentType, result),
      input: updatedNode.data.input
    };

    console.log('Returning nodeData:', nodeDataResponse);

    return NextResponse.json({
      success: true,
      result: result,
      nodeData: nodeDataResponse,
      message: `${effectiveAgentType} executed successfully`
    });
  } catch (error) {
    console.error(`Error executing single agent:`, error);

    // Update node with error using deep clone approach
    try {
      const latestErrorWorkflow = await ScriptWorkflow.findById(workflow._id)
        .select('nodes')
        .lean();
      const errorNodesClone = deepClone(latestErrorWorkflow?.nodes || []);
      const errorNode = errorNodesClone.find(n => n.id === nodeId);
      if (errorNode) {
        errorNode.data.status = 'error';
        errorNode.data.error = error.message;
        await persistNodeData(workflow._id, nodeId, errorNode.data);
        console.log(`Saved workflow with node ${nodeId} status: error`);
      }
    } catch (saveError) {
      console.error('Failed to save error state:', saveError);
    }

    return NextResponse.json({
      success: false,
      error: error.message
    }, { status: 500 });
  }
}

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
    const { workflowId, singleAgentId, agentType: requestedAgentType, customPrompt, getPromptOnly, preExecutedResult } = body;

    if (!workflowId) {
      return NextResponse.json(
        { error: 'Workflow ID is required' },
        { status: 400 }
      );
    }

    const workflow = await ScriptWorkflow.findOne({
      _id: workflowId,
      userId: session.user.id
    });

    if (!workflow) {
      return NextResponse.json(
        { error: 'Workflow not found' },
        { status: 404 }
      );
    }

    // Get user's personal API key (falls back to env var)
    const apiKey = await getUserGeminiKey(session);

    // Support prompt-only retrieval for client-side Puter.js execution
    if (getPromptOnly && singleAgentId) {
      const node = workflow.nodes.find(n => n.id === singleAgentId);
      if (!node) {
        return NextResponse.json({ error: 'Node not found' }, { status: 404 });
      }

      // Build context from workflow and any previously executed agents
      let agentContext = {
        storyBrief: workflow.brief || '',
        manuscript: workflow.inputs?.manuscript || workflow.inputs?.fullText || '',
        previousResults: {},
        customPrompt: customPrompt || node.data.customPrompt || null,
        workflowId: workflow._id.toString(),
      };

      for (const n of workflow.nodes) {
        if (n.id !== singleAgentId && n.data.result) {
          agentContext.previousResults[n.data.agentType] = n.data.result;

          if (n.data.agentType === 'story-intelligence') {
            agentContext.storyContext = n.data.result;
          } else if (n.data.agentType === 'knowledge-graph') {
            agentContext.knowledgeGraph = n.data.result;
          } else if (n.data.agentType === 'temporal-reasoning') {
            agentContext.timeline = n.data.result;
          } else if (n.data.agentType === 'continuity-validator') {
            agentContext.continuityReport = n.data.result;
          } else if (n.data.agentType === 'creative-coauthor') {
            agentContext.suggestions = n.data.result;
          } else if (n.data.agentType === 'intelligent-recall') {
            agentContext.memoryBank = n.data.result;
          }
        }
      }

      const effectiveAgentType = requestedAgentType || node.data.agentType;
      const prompt = getAgentPrompt(effectiveAgentType, agentContext);
      const finalPrompt = customPrompt ? `${customPrompt}\n\n${prompt}` : prompt;

      return NextResponse.json({
        success: true,
        prompt: finalPrompt
      });
    }

    // Support client-executed results save (via Puter.js)
    if (preExecutedResult && singleAgentId) {
      const nodeIndex = workflow.nodes.findIndex(n => n.id === singleAgentId);
      if (nodeIndex === -1) {
        return NextResponse.json({ error: 'Node not found' }, { status: 404 });
      }
      
      const node = workflow.nodes[nodeIndex];
      const effectiveAgentType = requestedAgentType || node.data.agentType;
      
      const latestNodesWorkflow = await ScriptWorkflow.findById(workflow._id)
        .select('nodes analysisContext')
        .lean();
      
      const nodesClone = deepClone(latestNodesWorkflow?.nodes || []);
      const updatedNode = nodesClone.find(n => n.id === singleAgentId);
      
      if (updatedNode) {
        updatedNode.data.status = 'success';
        updatedNode.data.result = preExecutedResult;
        updatedNode.data.output = formatAgentOutput(effectiveAgentType, preExecutedResult);
        updatedNode.data.error = null;
        updatedNode.data.input = {
          storyBrief: workflow.brief?.substring(0, 500) + '...',
          hasManuscript: !!(workflow.inputs?.manuscript || workflow.inputs?.fullText),
          previousAgents: nodesClone.filter(n => n.id !== singleAgentId && n.data.result).map(n => n.data.agentType)
        };
      }
      
      const updatedContext = {
        ...(latestNodesWorkflow?.analysisContext || {})
      };
      
      if (effectiveAgentType === 'story-intelligence') {
        updatedContext.storyContext = preExecutedResult;
      } else if (effectiveAgentType === 'knowledge-graph') {
        updatedContext.knowledgeGraph = preExecutedResult;
      } else if (effectiveAgentType === 'temporal-reasoning') {
        updatedContext.timeline = preExecutedResult;
      } else if (effectiveAgentType === 'continuity-validator') {
        updatedContext.continuityReport = preExecutedResult;
      } else if (effectiveAgentType === 'creative-coauthor') {
        updatedContext.suggestions = preExecutedResult;
      } else if (effectiveAgentType === 'intelligent-recall') {
        updatedContext.memoryBank = preExecutedResult;
      }
      
      await persistNodeData(workflow._id, singleAgentId, updatedNode?.data || node.data, {
        analysisContext: updatedContext
      });

      // Special storage of Knowledge Graph in Neo4j if database is connected
      if (effectiveAgentType === 'knowledge-graph' && preExecutedResult.characters) {
        try {
          const chapterId = `workflow-${workflow._id}`;
          await updateGraph({
            chapterId,
            chapterNumber: 1,
            summary: workflow.brief?.substring(0, 200) || '',
            workflowId: workflow._id.toString(),
            characters: preExecutedResult.characters || [],
            locations: preExecutedResult.locations || [],
            objects: preExecutedResult.objects || [],
            events: (preExecutedResult.events || []).map(e => ({
              ...e,
              characters: e.participants || [],
              type: e.type || 'action'
            })),
            relationships: (preExecutedResult.relationships || []).map(r => ({
              id: r.id,
              source: r.from,
              sourceType: 'Character',
              target: r.to,
              targetType: 'Character',
              type: r.type,
              description: r.description,
              strength: r.strength
            })),
            plotThreads: (preExecutedResult.plotThreads || []).map(p => ({
              ...p,
              status: p.status === 'active' ? 'developing' : 
                      p.status === 'resolved' ? 'resolved' :
                      p.status === 'dormant' ? 'abandoned' : 'introduced'
            })),
            stateChanges: [],
            temporalMarkers: [],
            version: 1,
            timestamp: new Date().toISOString(),
            context: {
              activeCharacters: (preExecutedResult.characters || []).map(c => c.name),
              currentLocation: preExecutedResult.locations?.[0]?.name || null,
              currentTimeline: 'present',
              recentEvents: (preExecutedResult.events || []).slice(0, 5).map(e => e.name),
              openPlotThreads: (preExecutedResult.plotThreads || []).filter(p => p.status === 'active').map(p => p.name),
              mood: 'neutral',
              tension: 'medium'
            }
          });
          console.log('[API Execute] Neo4j graph storage successful for pre-executed result');
        } catch (graphError) {
          console.warn('[API Execute] Optional Neo4j graph storage failed:', graphError);
        }
      }
      
      return NextResponse.json({
        success: true,
        result: preExecutedResult,
        nodeData: {
          ...updatedNode.data,
          status: 'success',
          result: preExecutedResult,
          output: formatAgentOutput(effectiveAgentType, preExecutedResult),
          input: updatedNode.data.input
        },
        message: `${effectiveAgentType} saved successfully (client-executed)`
      });
    }

    // Handle single agent execution
    if (singleAgentId) {
      return await executeSingleAgent(workflow, singleAgentId, requestedAgentType, customPrompt, apiKey);
    }

    // Full workflow execution
    // Update status to running - use deep clone approach
    let nodesClone = deepClone(workflow.nodes);

    workflow.status = 'running';
    workflow.lastRun = new Date();
    workflow.progress = {
      currentNode: nodesClone[0]?.id,
      completedNodes: [],
      totalNodes: nodesClone.length,
      errors: []
    };
    workflow.nodes = nodesClone;
    await persistWorkflow(workflow._id, {
      status: workflow.status,
      lastRun: workflow.lastRun,
      progress: workflow.progress,
      nodes: workflow.nodes
    });

    // Execute workflow nodes sequentially using the specialized agent executor
    const results = [];

    // Build the shared agent context from workflow data
    // The story brief is the PRIMARY story input from workflow creation
    let agentContext = {
      storyBrief: workflow.brief || '',
      manuscript: workflow.inputs?.manuscript || workflow.inputs?.fullText || '',
      previousResults: {},
      workflowId: workflow._id.toString(),
      apiKey: apiKey || undefined,
    };

    for (let i = 0; i < nodesClone.length; i++) {
      const node = nodesClone[i];
      try {
        // Update node to running - save for real-time UI progress feedback
        node.data.status = 'running';
        workflow.progress.currentNode = node.id;
        workflow.nodes = deepClone(nodesClone);
        await persistWorkflow(workflow._id, {
          progress: workflow.progress,
          nodes: workflow.nodes
        });

        const agentType = node.data.agentType;
        const agentDef = AGENT_DEFINITIONS[agentType];

        // Store input context for visibility
        node.data.input = {
          storyBrief: agentContext.storyBrief?.substring(0, 500) + '...',
          hasManuscript: !!agentContext.manuscript,
          previousAgents: Object.keys(agentContext.previousResults)
        };

        // Execute the specialized agent with shared context
        console.log(`Executing specialized agent: ${agentType}`);
        const { result, updatedContext } = await executeAgent(agentType, agentContext);

        // Update the shared context for subsequent agents
        agentContext = updatedContext;

        results.push({
          nodeId: node.id,
          agentType: agentType,
          agentName: agentDef?.name || node.data.label,
          result
        });

        // Update node with results in memory (persisted in final save)
        node.data.status = 'success';
        node.data.result = result;
        node.data.output = formatAgentOutput(agentType, result);

        // Update progress in memory
        workflow.progress.completedNodes.push(node.id);
        console.log(`Agent ${node.id} (${agentType}) completed successfully (will persist in final save)`);

      } catch (error) {
        console.error(`Error executing node ${node.id}:`, error);
        node.data.status = 'error';
        node.data.error = error.message;
        workflow.progress.errors.push({
          nodeId: node.id,
          error: error.message
        });
        // Save on error to persist partial progress before continuing
        workflow.nodes = deepClone(nodesClone);
        await persistWorkflow(workflow._id, {
          progress: workflow.progress,
          nodes: workflow.nodes
        });
        // Continue to next agent instead of breaking - allow partial success
        continue;
      }
    }

    // Update final status
    const hasErrors = workflow.progress.errors.length > 0;
    const allFailed = workflow.progress.completedNodes.length === 0;
    workflow.status = allFailed ? 'error' : (hasErrors ? 'partial' : 'completed');
    workflow.progress.currentNode = undefined;

    // Store the full context for knowledge graph visualization
    workflow.analysisContext = agentContext;

    // Final save with all nodes including their results
    workflow.nodes = deepClone(nodesClone);
    await persistWorkflow(workflow._id, {
      status: workflow.status,
      progress: workflow.progress,
      analysisContext: workflow.analysisContext,
      nodes: workflow.nodes
    });
    console.log('Final workflow save complete. Nodes with results:', nodesClone.filter(n => n.data.result).length);

    const persistedWorkflow = await ScriptWorkflow.findById(workflow._id);

    return NextResponse.json({
      success: !allFailed,
      workflow: persistedWorkflow || workflow,
      results,
      summary: generateExecutionSummary(results, agentContext)
    });
  } catch (error) {
    console.error('Error executing workflow:', error);
    return NextResponse.json(
      { error: 'Failed to execute workflow' },
      { status: 500 }
    );
  }
}

/**
 * Format agent output for display
 */
function formatAgentOutput(agentType, result) {
  try {
    switch (agentType) {
      case 'story-intelligence':
        return `**Genre:** ${result.genre}\n**Themes:** ${result.themes?.join(', ')}\n**Setting:** ${result.setting}\n**Main Conflict:** ${result.mainConflict}`;

      case 'knowledge-graph':
        return `**Characters:** ${result.characters?.length || 0}\n**Locations:** ${result.locations?.length || 0}\n**Events:** ${result.events?.length || 0}\n**Relationships:** ${result.relationships?.length || 0}\n**Plot Threads:** ${result.plotThreads?.length || 0}`;

      case 'temporal-reasoning':
        return `**Timeline Events:** ${result.chronologicalEvents?.length || 0}\n**Flashbacks:** ${result.flashbacks?.length || 0}\n**Causal Chains:** ${result.causalChains?.length || 0}\n**Issues Found:** ${result.temporalIssues?.length || 0}`;

      case 'continuity-validator':
        return `**Continuity Score:** ${result.continuityScore}/100\n**Contradictions:** ${result.contradictions?.length || 0}\n**Errors:** ${result.errors?.length || 0}\n**Recommendations:** ${result.recommendations?.length || 0}`;

      case 'creative-coauthor':
        return `**Scene Suggestions:** ${result.sceneSuggestions?.length || 0}\n**Plot Developments:** ${result.plotDevelopments?.length || 0}\n**Dialogue Ideas:** ${result.dialogueImprovements?.length || 0}\n**Character Arcs:** ${result.characterArcGuidance?.length || 0}`;

      case 'intelligent-recall':
        return `**Insights Generated:** ${result.length || 0}\n${result.slice(0, 3).map(a => `• ${a.query}`).join('\n')}`;

      case 'cinematic-teaser':
        return `**Tagline:** ${result.tagline}\n**Visual Scenes:** ${result.visualPrompts?.length || 0}\n**Hooks:** ${result.hooks?.join(' | ')}`;

      default:
        return typeof result === 'string' ? result : JSON.stringify(result, null, 2);
    }
  } catch (error) {
    return typeof result === 'string' ? result : JSON.stringify(result, null, 2);
  }
}

/**
 * Generate execution summary
 */
function generateExecutionSummary(results, context) {
  const summary = {
    agentsExecuted: results.length,
    successfulAgents: results.filter(r => !r.result?.error).length,
    storyAnalyzed: !!context.storyContext,
    knowledgeGraphBuilt: !!context.knowledgeGraph,
    timelineAnalyzed: !!context.timeline,
    continuityChecked: !!context.continuityReport,
    suggestionsGenerated: !!context.suggestions,
    teaserCreated: !!context.teaserContent,
    highlights: []
  };

  if (context.storyContext) {
    summary.highlights.push(`Genre identified: ${context.storyContext.genre}`);
  }
  if (context.knowledgeGraph) {
    summary.highlights.push(`${context.knowledgeGraph.characters?.length || 0} characters mapped`);
  }
  if (context.continuityReport) {
    summary.highlights.push(`Continuity score: ${context.continuityReport.continuityScore}/100`);
  }
  if (context.teaserContent) {
    summary.highlights.push(`Trailer tagline: "${context.teaserContent.tagline}"`);
  }

  return summary;
}
