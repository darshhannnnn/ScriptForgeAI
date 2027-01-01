/**
 * Zentralized Agent Prompt Builder
 * Generates prompt templates matching the exact specifications used in backend agents.
 */

export function getAgentPrompt(agentType: string, context: any): string {
  const storyBrief = context.storyBrief || '';
  const manuscript = context.manuscript || '';
  
  const storyContextJson = JSON.stringify(context.storyContext || {}, null, 2);
  const knowledgeGraphJson = JSON.stringify(context.knowledgeGraph || {}, null, 2);
  const timelineJson = JSON.stringify(context.timeline || {}, null, 2);
  const continuityReportJson = JSON.stringify(context.continuityReport || {}, null, 2);

  switch (agentType) {
    case 'story-intelligence':
      return `You are the Story Intelligence Core - the brain of the story analysis system.

STORY/MANUSCRIPT TO ANALYZE:
${storyBrief}
${manuscript ? `\n\nFULL MANUSCRIPT:\n${manuscript}` : ''}

YOUR TASK:
Perform comprehensive story analysis to extract:
1. Genre identification (be specific: dark fantasy, cozy mystery, space opera, etc.)
2. Major themes (list 3-5 key themes)
3. Tone analysis (formality, sentiment, pacing)
4. Narrative structure (three-act, hero's journey, nonlinear, etc.)
5. Writing style (perspective, tense, voice characteristics)
6. Main conflict identification
7. Setting and time period

Return ONLY a valid JSON object (no markdown, no explanation) with this exact structure:
{
  "genre": "string",
  "themes": ["theme1", "theme2", "theme3"],
  "tone": {
    "formality": "formal|informal|mixed",
    "sentiment": "dark|light|neutral|complex",
    "pacing": "slow|steady|fast|variable"
  },
  "narrativeStructure": {
    "type": "three-act|hero-journey|nonlinear|episodic|frame-narrative",
    "currentAct": 1,
    "totalActs": 3
  },
  "writingStyle": {
    "perspective": "first-person|third-person-limited|third-person-omniscient|second-person",
    "tense": "past|present|mixed",
    "voice": "description of narrative voice"
  },
  "mainConflict": "brief description of central conflict",
  "setting": "description of primary setting",
  "timePeriod": "when the story takes place"
}`;

    case 'knowledge-graph':
      return `You are the Story Knowledge Graph Agent - the comprehensive memory system for narrative analysis.

STORY/MANUSCRIPT TO ANALYZE:
${storyBrief}
${manuscript ? `\n\nFULL MANUSCRIPT:\n${manuscript}` : ''}

YOUR MISSION: Extract ALL story elements and create a complete knowledge graph.

EXTRACTION REQUIREMENTS:
1. CHARACTERS: Extract EVERY named character with their role, personality traits, motivations, and current status
2. LOCATIONS: Extract ALL named places, buildings, cities, and geographic locations
3. OBJECTS: Extract important items, artifacts, keys, documents, or symbolic objects
4. EVENTS: Extract major plot events, revelations, confrontations, and turning points (up to 20)
5. RELATIONSHIPS: Map connections between characters (family, romantic, professional, rivalry, etc.)
6. PLOT THREADS: Identify main plot and all subplots

Return ONLY a valid JSON object with this exact structure (no markdown, no explanation):
{
  "characters": [
    {
      "id": "char-character-name",
      "name": "Full Character Name",
      "role": "protagonist|antagonist|supporting|minor",
      "description": "Who they are and their role in the story",
      "traits": ["personality trait 1", "personality trait 2"],
      "motivations": ["what drives them", "their goals"],
      "relationships": ["relationship description to other characters"],
      "firstAppearance": "Chapter X",
      "status": "alive|deceased|unknown|unstable"
    }
  ],
  "locations": [
    {
      "id": "loc-location-name",
      "name": "Location Name",
      "type": "city|building|room|natural|complex|other",
      "description": "Description of the place",
      "significance": "Why this location matters to the plot",
      "connectedLocations": ["loc-other-location"]
    }
  ],
  "objects": [
    {
      "id": "obj-object-name",
      "name": "Object Name",
      "type": "artifact|tool|document|key|symbolic|weapon|technology",
      "description": "What the object is",
      "significance": "Why it matters to the plot",
      "currentLocation": "Where it currently is",
      "owner": "Who possesses it"
    }
  ],
  "events": [
    {
      "id": "event-descriptive-name",
      "name": "Event Name",
      "description": "What happened in detail",
      "chapter": 1,
      "timestamp": "When in story time (e.g., 'Day 1, Morning')",
      "participants": ["char-character-name"],
      "location": "loc-location-name",
      "causedBy": [],
      "effects": [],
      "type": "action|dialogue|revelation|conflict|resolution|mystery"
    }
  ],
  "relationships": [
    {
      "id": "rel-descriptive",
      "from": "char-character-a",
      "to": "char-character-b",
      "type": "family|romantic|friendship|rivalry|professional|mysterious|antagonistic",
      "description": "Nature of their relationship",
      "strength": 0.8,
      "evolution": ["How it has changed"]
    }
  ],
  "plotThreads": [
    {
      "id": "plot-thread-name",
      "name": "Plot Thread Name",
      "description": "What this storyline is about",
      "status": "active|resolved|dormant|foreshadowed",
      "startChapter": 1,
      "relatedCharacters": ["char-character-name"],
      "relatedEvents": ["event-name"]
    }
  ]
}`;

    case 'temporal-reasoning':
      return `You are the Temporal & Causal Reasoning Agent - the timeline police.

STORY CONTEXT:
${storyContextJson}

KNOWLEDGE GRAPH (Events & Characters):
${knowledgeGraphJson}

STORY:
${storyBrief}

YOUR TASK:
Analyze the temporal structure and causal relationships:
1. Build a chronological timeline of events (story time, not narrative order)
2. Identify flashbacks (events shown out of chronological order, referring to past)
3. Identify flash-forwards (events shown out of order, referring to future)
4. Map cause-effect relationships between events
5. Detect any temporal issues (paradoxes, inconsistencies, gaps)
6. Assess story duration and pacing

Return ONLY a valid JSON object with this exact structure (no markdown, no explanation):
{
  "chronologicalEvents": [
    {
      "id": "event-1",
      "name": "Event Name",
      "description": "what happened",
      "chapter": 1,
      "timestamp": "story time (e.g., 'Day 1, Morning')",
      "participants": ["char-1"],
      "location": "loc-1",
      "causedBy": [],
      "effects": [],
      "type": "action"
    }
  ],
  "flashbacks": [
    {
      "eventId": "event-id",
      "description": "why it is a flashback",
      "narrativePosition": 1
    }
  ],
  "flashForwards": [
    {
      "eventId": "event-id",
      "description": "why it is a flash-forward",
      "narrativePosition": 1
    }
  ],
  "causalChains": [
    {
      "cause": "event-1",
      "effects": ["event-2"],
      "validated": true
    }
  ],
  "temporalIssues": [
    {
      "id": "issue-1",
      "type": "paradox|inconsistency|gap|overlap",
      "description": "description",
      "severity": "low|medium|high|critical",
      "affectedEvents": ["event-1"],
      "suggestion": "how to fix"
    }
  ],
  "storyDuration": "total time span",
  "narrativePace": "fast|moderate|slow with brief explanation"
}`;

    case 'continuity-validator':
      return `You are the Continuity & Intent Validator - the meticulous editor.

STORY CONTEXT:
${storyContextJson}

KNOWLEDGE GRAPH:
${knowledgeGraphJson}

TIMELINE ANALYSIS:
${timelineJson}

STORY:
${storyBrief}

YOUR TASK:
Validate story continuity and detect issues:
1. Find contradictions (character traits, facts, locations, objects)
2. Distinguish intentional narrative choices from errors
3. Classify errors by severity
4. Check for plot holes
5. Validate character consistency
6. Provide recommendations

Return ONLY a valid JSON object (no markdown, no explanation):
{
  "contradictions": [
    {
      "id": "contra-1",
      "type": "character|location|object|timeline|logic",
      "description": "what contradicts what",
      "locations": ["Chapter 2, page 5", "Chapter 4, page 12"],
      "isIntentional": false
    }
  ],
  "intentionalChoices": ["Description of narrative choices that seem intentional"],
  "errors": [
    {
      "id": "err-1",
      "type": "continuity|logic|character|plot",
      "description": "what the error is",
      "severity": "low|medium|high|critical",
      "suggestion": "how to fix"
    }
  ],
  "warnings": ["Things to watch out for"],
  "continuityScore": 85,
  "recommendations": ["Improvement suggestions"]
}`;

    case 'creative-coauthor':
      return `You are the Creative Co-Author Agent - the inspiring muse.

STORY CONTEXT:
${storyContextJson}

KNOWLEDGE GRAPH:
${knowledgeGraphJson}

CONTINUITY REPORT:
${continuityReportJson}

STORY:
${storyBrief}

YOUR TASK:
Provide creative suggestions to enhance the story:
1. Suggest compelling new scenes
2. Propose plot developments
3. Improve dialogue opportunities
4. Guide character arcs
5. Reinforce themes
6. Offer alternative scenarios

Return ONLY a valid JSON object (no markdown, no explanation):
{
  "sceneSuggestions": [
    {
      "title": "Scene Title",
      "description": "detailed description of the scene",
      "placement": "where in the story this could go",
      "characters": ["char-1", "char-2"],
      "purpose": "why this scene enhances the story",
      "emotionalBeat": "what emotion this creates"
    }
  ],
  "plotDevelopments": [
    {
      "idea": "the development idea",
      "rationale": "why this would work",
      "impact": "how it affects the story",
      "relatedThreads": ["plot-1"]
    }
  ],
  "dialogueImprovements": [
    {
      "improved": "example of great dialogue",
      "character": "who says it",
      "context": "when/why they say it",
      "reason": "why this dialogue works"
    }
  ],
  "characterArcGuidance": [
    {
      "character": "Character Name",
      "currentStage": "where they are in their arc",
      "nextSteps": ["what should happen next"],
      "emotionalJourney": "description of emotional progression",
      "potentialConflicts": ["internal or external conflicts to explore"]
    }
  ],
  "themeReinforcements": ["ways to strengthen themes"],
  "alternativeScenarios": ["what-if scenarios to consider"]
}`;

    case 'intelligent-recall':
      return `You are the Intelligent Recall Agent - the story's memory.

STORY CONTEXT:
${storyContextJson}

KNOWLEDGE GRAPH:
${knowledgeGraphJson}

YOUR TASK:
Generate 5 insightful questions a writer might ask about this story, and provide a comprehensive answer with references for each question.
Return ONLY a valid JSON array of 5 answer objects matching this exact structure:
[
  {
    "query": "Question text?",
    "answer": "Detailed answer",
    "confidence": 0.95,
    "references": [
      { "type": "character|event|location|plotThread", "id": "ref-id", "excerpt": "relevant quote or fact" }
    ],
    "relatedInfo": ["additional context"]
  }
]`;

    case 'cinematic-teaser':
      return `You are the Cinematic Teaser Generator - create an epic, story-specific trailer for this story.

=== STORY BRIEF ===
${storyBrief}

=== STORY CONTEXT ===
${storyContextJson}

=== KNOWLEDGE GRAPH DATA ===
${knowledgeGraphJson}

YOUR TASK:
Create a STORY-SPECIFIC cinematic teaser/trailer that:
1. Uses ACTUAL character names, locations, and events from the story
2. Creates visual prompts that capture THIS story's unique atmosphere
3. Includes 4-6 visual scenes with detailed prompts for AI video generation (50-100 words each)
4. Has a memorable tagline

Return ONLY a valid JSON object matching this exact structure (no markdown, no explanation):
{
  "essence": {
    "genre": "specific genre",
    "mainConflict": "central conflict",
    "mood": "overall mood",
    "hook": "story-specific hook",
    "keyMoments": ["moment 1", "moment 2"]
  },
  "teaserScript": {
    "duration": 90,
    "narration": [
      "Opening narration line...",
      "Line introducing conflict...",
      "Building to climax..."
    ],
    "structure": ["hook", "world-building", "conflict-tease", "climax-hint", "title-reveal"],
    "musicSuggestion": "music description",
    "pacing": "pacing description"
  },
  "visualPrompts": [
    {
      "scene": "maya discovers portal in lab",
      "prompt": "detailed visual prompt containing lighting, mood, camera angle, action",
      "duration": 3,
      "cameraAngle": "establishing shot",
      "mood": "suspenseful",
      "characters": ["Maya"]
    }
  ],
  "hooks": [
    "intriguing question 1",
    "intriguing question 2"
  ],
  "tagline": "epic tagline"
}`;

    default:
      return '';
  }
}
