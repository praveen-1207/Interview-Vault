import { ago, examples, names } from './examples'
export function scan(index: number) {
  const [, city, role, project] = examples[index]
  const skills = [
    ['SQL', 'API design', 'Idempotency'],
    ['React', 'TypeScript', 'Accessibility'],
    ['SQL', 'Power BI', 'Statistics'],
    ['Embedded C', 'Sensors', 'RTOS'],
    ['Test design', 'Playwright', 'API testing'],
    ['Java', 'Spring', 'JVM profiling'],
    ['Python', 'Model evaluation', 'Monitoring'],
    ['Requirements', 'Process mapping', 'UAT'],
    ['CI/CD', 'Docker', 'Terraform'],
    ['SQL', 'Streaming', 'Spark'],
    ['Figma', 'Prototyping', 'User research'],
    ['Kotlin', 'Jetpack Compose', 'Room'],
    ['Networking', 'Cloud storage', 'Terraform'],
    ['Research', 'Prioritisation', 'Product metrics'],
    ['Python', 'CSV parsing', 'Testing'],
  ][index]
  return {
    id: crypto.randomUUID(),
    role,
    created_at: ago(index),
    data: {
      ats: 78,
      role_match: 75,
      required: { matched: skills.slice(0, 2), partial: [skills[2]], missing: [] },
      preferred: { matched: [], partial: [], missing: ['Technical writing'] },
      findings: {
        strength: 'Relevant project on ' + project,
        improvement: 'Add evidence of ' + skills[2] + ' and quantify the result.',
      },
      criteria: { skills },
      breakdown: { note: 'Example scores only' },
      profile: { candidate: names[index], city, project },
      sources: ['Fictional resume'],
    },
  }
}

export function session(index: number, limit: number, completed = false) {
  const [, city, role, , question, answer, follow, reply] = examples[index]
  const prompts = [
    question,
    follow,
    'How would you validate your solution with the team in ' + city + '?',
  ]
  const history: { question: string; answer: string; score?: number; feedback?: object }[] =
    completed
      ? [
          { question, answer, score: 80, feedback: { tip: 'Include a concrete test case.' } },
          { question: follow, answer: reply, score: 80 },
        ]
      : []
  return {
    id: crypto.randomUUID(),
    role,
    created_at: ago(completed ? index + 1 : 0),
    status: completed ? 'complete' : 'active',
    data: {
      history,
      limit,
      current: completed ? undefined : { question, topic: role },
      report: completed ? 'Example score 80/100. Add a measurable result to your answer.' : '',
    },
    prompts,
  }
}
