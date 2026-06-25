require('dotenv').config();

// ── Anthropic API helper ───────────────────────────────────────────────────────
async function callAnthropic(prompt, maxTokens) {
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) return null;

  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': key,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model: 'claude-sonnet-4-20250514',
      max_tokens: maxTokens || 1500,
      messages: [{ role: 'user', content: prompt }],
    }),
  });

  if (!res.ok) throw new Error(`Anthropic ${res.status}: ${await res.text()}`);
  const data = await res.json();
  const raw  = (data.content?.[0]?.text || '').replace(/```json[\s\S]*?```|```/g, '').trim();
  return JSON.parse(raw);
}

// ── Build AI prompt with every question + answer ───────────────────────────────
async function evaluateWithAI(transcript, context, qaList) {
  const qSection = qaList.map((qa, i) => {
    const ans     = (qa.answer || '').trim();
    const skipped = qa.skipped || ans.length < 8;
    return [
      `Question ${i + 1}: ${qa.question}`,
      `Answer   : ${ans || '(no answer given)'}`,
      `Status   : ${skipped ? '⚠️ SKIPPED or no speech detected' : `Answered (${qa.timeSpent || 0}s)`}`,
    ].join('\n');
  }).join('\n\n');

  const prompt = `You are an expert technical interview coach evaluating a mock interview for a college student targeting software engineering / tech roles.

${context ? `Context:\n${context}\n` : ''}
Here is each question with what the candidate actually said:

${qSection}

IMPORTANT RULES:
- For any SKIPPED question give score 0 and clearly explain what they should have said.
- For partial answers give honest low score and explain what was missing.
- Be specific and actionable in every feedback line.

Respond ONLY with a valid JSON object — no markdown, no extra text:
{
  "score": <overall 1-10 integer>,
  "strengths": "<2-3 specific strengths, max 200 chars>",
  "improvements": "<2-3 actionable improvements, max 200 chars>",
  "feedback": "<2-3 sentences overall coaching advice>",
  "categories": {
    "communication": <1-10>,
    "technical": <1-10>,
    "confidence": <1-10>,
    "structure": <1-10>
  },
  "question_feedbacks": [
    ${qaList.map((_, i) => `{
      "question_number": ${i + 1},
      "score": <0-10>,
      "status": "<answered|partial|skipped>",
      "feedback": "<specific 1-2 sentence feedback for this question>",
      "what_they_said": "<brief summary or 'No answer given'>",
      "what_they_should_have_said": "<ideal answer hint — especially important if skipped or partial>"
    }`).join(',\n    ')}
  ]
}`;

  return callAnthropic(prompt, 2000);
}

// ── Heuristic fallback — works 100% offline, still gives per-Q feedback ────────
function heuristicEvaluate(qaList) {
  const qFeedbacks = qaList.map((qa, i) => {
    const ans      = (qa.answer || '').trim();
    const words    = ans.split(/\s+/).filter(Boolean).length;
    const skipped  = qa.skipped || words < 8;
    const partial  = !skipped && words < 35;

    // keyword scoring
    const posWords = ['implemented','built','designed','led','optimized','improved','achieved',
                      'project','result','impact','algorithm','database','api','deployed',
                      'react','node','python','java','system','architecture'];
    const structWords = ['first','because','therefore','result','situation','task','action',
                         'example','so','then','finally','outcome'];
    const posHits  = ans.toLowerCase().split(/\s+/).filter(w => posWords.includes(w)).length;
    const struHits = ans.toLowerCase().split(/\s+/).filter(w => structWords.includes(w)).length;

    let qScore = 0;
    if (!skipped) {
      qScore = 4;
      if (words > 30)  qScore++;
      if (words > 70)  qScore++;
      if (words > 130) qScore++;
      qScore += Math.min(Math.floor(posHits * 0.6), 2);
      qScore += Math.min(Math.floor(struHits * 0.5), 1);
      qScore  = Math.min(10, qScore);
    }

    let feedbackText = '';
    let idealHint    = '';

    if (skipped) {
      feedbackText = `Question ${i+1} was not answered. This will hurt your score significantly in a real interview — always attempt every question, even if you're unsure.`;
      idealHint    = `Prepare a 45–60 second answer using STAR format: describe the Situation, your Task, the Action you took, and the Result/outcome.`;
    } else if (partial) {
      feedbackText = `Your answer to Q${i+1} was too brief (${words} words). You need at least 40–50 words to give a complete response. Add specific details, numbers, and examples.`;
      idealHint    = `Expand with a concrete example: what exactly did you do, what tools/tech did you use, and what was the measurable outcome?`;
    } else if (qScore >= 8) {
      feedbackText = `Strong answer to Q${i+1}! Good use of specifics and structure. Minor tip: quantify your impact with numbers (e.g. "reduced load time by 40%").`;
      idealHint    = `Continue adding measurable outcomes and technical depth to make answers even stronger.`;
    } else if (qScore >= 6) {
      feedbackText = `Decent answer for Q${i+1} but it needs more depth. You spoke for ${words} words — aim for 60–80 words with a clear STAR structure.`;
      idealHint    = `Add: what was the specific problem, what did YOU do (not the team), and what was the end result?`;
    } else {
      feedbackText = `Answer to Q${i+1} lacked technical depth and structure. Focus on the Action and Result parts of STAR — what you specifically built or solved and the outcome.`;
      idealHint    = `Give a 3-part answer: context (1 sentence) → what you did (2-3 sentences with tech details) → the result (1 sentence with numbers if possible).`;
    }

    return {
      question_number: i + 1,
      score:  qScore,
      status: skipped ? 'skipped' : partial ? 'partial' : 'answered',
      feedback: feedbackText,
      what_they_said: skipped ? 'No answer given' : ans.slice(0, 150) + (ans.length > 150 ? '…' : ''),
      what_they_should_have_said: idealHint,
    };
  });

  // Overall score = weighted average with heavy penalty for skips
  const skipCount    = qFeedbacks.filter(q => q.status === 'skipped').length;
  const answeredQs   = qFeedbacks.filter(q => q.status !== 'skipped');
  const avgAnswered  = answeredQs.length
    ? answeredQs.reduce((s, q) => s + q.score, 0) / answeredQs.length
    : 2;
  const skipPenalty  = skipCount * 1.2;
  const overall      = Math.max(2, Math.min(10, Math.round(avgAnswered - skipPenalty)));

  const skipNote = skipCount > 0
    ? `${skipCount} question${skipCount > 1 ? 's were' : ' was'} skipped. `
    : '';

  return {
    score: overall,
    strengths: answeredQs.length > 0
      ? `Attempted ${answeredQs.length}/${qaList.length} questions.${answeredQs.length === qaList.length ? ' Full attempt — good commitment.' : ''}`
      : 'Attempted the interview session.',
    improvements: `${skipNote}Use STAR format and add specific numbers and outcomes to every answer.`,
    feedback: `${skipNote}Practice answering all ${qaList.length} questions within 60 seconds each. Focus on concrete examples with measurable results.`,
    categories: {
      communication: Math.max(2, overall - (skipCount > 0 ? 1 : 0)),
      technical:     Math.max(2, overall - 1),
      confidence:    Math.max(2, overall - (skipCount > 1 ? 2 : 0)),
      structure:     Math.max(2, overall - (skipCount > 0 ? 2 : 1)),
    },
    question_feedbacks: qFeedbacks,
  };
}

// ── Main export ────────────────────────────────────────────────────────────────
async function evaluateAnswers({ transcript, context, qaData }) {
  // Parse qaData if sent as JSON string
  let qa = qaData;
  if (typeof qa === 'string') {
    try { qa = JSON.parse(qa); } catch { qa = []; }
  }
  if (!Array.isArray(qa)) qa = [];

  // 1. Try real Claude AI first
  if (qa.length > 0) {
    try {
      const result = await evaluateWithAI(transcript, context, qa);
      if (result && typeof result.score === 'number') return result;
    } catch (e) {
      console.warn('[llmClient] AI call failed, using heuristic:', e.message);
    }
  }

  // 2. Heuristic fallback — always gives per-question breakdown
  return heuristicEvaluate(qa.length > 0 ? qa : []);
}

module.exports = { evaluateAnswers };
