// Usage: node src/utils/checkStudySessionStatus.js <projectId>
// Or import and use in your frontend code

import fetch from 'node-fetch';

const SUPABASE_URL = 'https://vgmxuhmfyaefcwhlnfmx.supabase.co';
const SUPABASE_API_KEY = process.env.SUPABASE_ANON_KEY || '<YOUR_ANON_KEY_HERE>';

async function checkStudySessionStatus(projectId) {
  const url = `${SUPABASE_URL}/rest/v1/study_sessions?project_id=eq.${projectId}`;
  const resp = await fetch(url, {
    headers: {
      'apikey': SUPABASE_API_KEY,
      'Authorization': `Bearer ${SUPABASE_API_KEY}`,
    },
  });
  if (!resp.ok) {
    console.error('Error:', resp.status, await resp.text());
    return null;
  }
  const data = await resp.json();
  // Filter for child sessions
  const modes = ['flashcards', 'quiz', 'summarize'];
  const childSessions = data.filter(s => modes.includes(s.type));
  return childSessions;
}

// If run directly from node, print results
if (require.main === module) {
  const projectId = process.argv[2];
  if (!projectId) {
    console.error('Usage: node checkStudySessionStatus.js <projectId>');
    process.exit(1);
  }
  checkStudySessionStatus(projectId).then(sessions => {
    console.log('Child sessions:', sessions);
  });
}

module.exports = checkStudySessionStatus;
