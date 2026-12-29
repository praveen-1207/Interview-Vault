import type { AxiosAdapter, InternalAxiosRequestConfig } from 'axios'
import { ago, examples, interviews, names, sampleFeedback } from './examples'
import { queryClient } from './queryClient'
import type { InterviewQuestionDraft } from '@/features/interviews/experienceTypes'

const user = {
  id: 'candidate',
  name: names[0],
  email: 'kavin.selvam@example.invalid',
  is_admin: true,
  created_at: ago(240),
  public_username: 'kavin',
}
const saved = new Set(['sample-0', 'sample-3', 'sample-5'])
const companies = interviews.map((i) => i.company)
const evaluation = { score: 8, feedback: sampleFeedback, model: 'Sample feedback' }
const answers = new Map<string, string>()
const evaluated = new Map<string, string>()
for (const item of interviews.filter((i) => saved.has(i.id))) {
  const first = item.rounds[0].questions[0]
  answers.set(first.id, first.user_answer)
  evaluated.set(first.id, item.id)
}
const id = () => crypto.randomUUID()
const matches = (text: string, filter?: string) =>
  !filter || text.toLowerCase().includes(filter.toLowerCase())

function company(name: string) {
  const existing = companies.find((c) => c.name.toLowerCase() === name.toLowerCase())
  if (existing) return existing
  const item = { id: id(), name }
  companies.push(item)
  return item
}
function scan(index: number) {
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
    id: id(),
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
      profile: { candidate: user.name, city, project },
      sources: ['Fictional resume'],
    },
  }
}
const scans = [scan(0), scan(1), scan(2)]
function session(index: number, limit: number, completed = false) {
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
    id: id(),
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
const sessions = [session(0, 2, true), session(2, 2, true)]
function coach(kind: string, key: string, body: FormData | Record<string, string>, method: string) {
  if (kind === 'roles') return examples.map((row) => row[2]).sort()
  const records = kind === 'sessions' ? sessions : scans
  if (method === 'get')
    return key
      ? records.find((r) => r.id === key)
      : records.map(({ id, role, created_at }) => ({
          id,
          role,
          created_at,
          status: sessions.find((s) => s.id === id)?.status,
        }))
  if (body instanceof FormData) {
    scans.unshift(scan(examples.findIndex((e) => e[2] === body.get('role'))))
    return scans[0]
  }
  if (!key) {
    sessions.unshift(
      session(
        examples.findIndex((e) => e[2] === body.role),
        Number(body.limit),
      ),
    )
    return sessions[0]
  }
  const record = sessions.find((s) => s.id === key)!
  const d = record.data
  if (body.action !== 'end' && d.current)
    d.history.push({
      question: d.current.question,
      answer: body.action === 'answer' ? body.answer : '',
      ...(body.action === 'answer'
        ? { score: 80, feedback: { example: 'Explain a trade-off and show how you tested it.' } }
        : {}),
    })
  if (body.action === 'end' || d.history.length >= d.limit) {
    record.status = 'complete'
    d.current = undefined
    d.report =
      'Demo complete. Review your answers and compare them with the examples in Question Library.'
  } else d.current = { question: record.prompts[d.history.length], topic: record.role }
  return record
}

function respond(config: InternalAxiosRequestConfig) {
  const { url = '', params: f = {}, method = 'get' } = config
  const body = typeof config.data === 'string' ? JSON.parse(config.data) : (config.data ?? {})
  const [, area, key, action, sub, qid, operation] = url.split('/')
  if (url === '/auth/me') {
    if (method === 'patch') user.name = body.name
    return user
  }
  if (area === 'coach') return coach(key, action, body, method)
  if ((key === 'companies' && area === 'community') || area === 'companies') return companies
  if (url === '/interviews/evaluate-answer') return evaluation
  if (url === '/interviews/experience') {
    const created_at = ago(0),
      interview_id = id()
    const rounds: (typeof interviews)[number]['rounds'] = []
    for (const q of body.questions as (InterviewQuestionDraft & { ai_feedback?: string })[]) {
      let round = rounds.find((r) => r.name === q.round_name)
      if (!round) {
        round = { id: id(), name: q.round_name, interview_id, created_at, questions: [] }
        rounds.push(round)
      }
      round.questions.push({
        id: id(),
        round_id: round.id,
        created_at,
        question: q.question,
        user_answer: q.user_answer,
        category: q.category,
        difficulty: q.difficulty || 'medium',
        order_index: round.questions.length,
        ai_answer: q.ai_feedback || null,
      })
    }
    interviews.unshift({
      ...body,
      id: interview_id,
      user_id: user.id,
      company: company(body.company_name || 'Company not specified'),
      created_at,
      updated_at: created_at,
      rounds,
      publication_status: 'draft',
      publish_consent: false,
    })
    return interviews[0]
  }
  const rounds = interviews.flatMap((i) => i.rounds)
  if (area === 'rounds') {
    const round = rounds.find((r) => r.id === key)!
    if (method === 'delete') {
      const parent = interviews.find((i) => i.id === round.interview_id)!
      parent.rounds = parent.rounds.filter((r) => r !== round)
    } else
      round.questions.push({
        ...body,
        id: id(),
        round_id: key,
        created_at: ago(0),
        order_index: round.questions.length,
        ai_answer: null,
      })
    return round
  }
  if (area === 'questions' && key !== 'search') {
    const round = rounds.find((r) => r.questions.some((q) => q.id === key))!
    const q = round.questions.find((q) => q.id === key)!
    if (method === 'delete') round.questions = round.questions.filter((item) => item !== q)
    else if (action === 'analyze') q.ai_answer = sampleFeedback
    else Object.assign(q, body)
    return action === 'analyze' ? { question: q } : q
  }
  if (area === 'interviews') {
    if (!key)
      return interviews.filter(
        (i) => (!f.status || i.status === f.status) && matches(i.role + ' ' + i.company.name, f.q),
      )
    const item = interviews.find((i) => i.id === key)
    if (!item) return null
    if (method === 'delete') {
      interviews.splice(interviews.indexOf(item), 1)
      saved.delete(key)
    }
    if (method === 'put') {
      Object.assign(item, body)
      if (body.company_name) item.company = company(body.company_name)
    }
    if (action === 'rounds')
      item.rounds.push({
        id: id(),
        interview_id: key,
        created_at: ago(0),
        name: body.name,
        questions: [],
      })
    if (action === 'submit' || action === 'withdraw') {
      item.publication_status = action === 'submit' ? 'pending_review' : 'draft'
      item.publish_consent = action === 'submit'
    }
    return item
  }
  const experiences = interviews.map((i) => ({
    ...i,
    rounds_count: i.rounds.length,
    question_count: i.rounds.reduce((n, r) => n + r.questions.length, 0),
  }))
  if (area === 'analytics') {
    const count = (status: string) => interviews.filter((i) => i.status === status).length
    if (key === 'summary')
      return {
        total: interviews.length,
        selected: count('selected'),
        rejected: count('rejected'),
        waiting: count('waiting') + count('in_progress'),
        approved: interviews.filter((i) => i.publication_status === 'approved').length,
        pending: interviews.filter((i) => i.publication_status === 'pending_review').length,
        saved_count: saved.size,
        evaluations_used: evaluated.size,
        evaluation_limit: 5,
        recent: interviews.slice(0, 5),
      }
    if (key === 'companies')
      return companies
        .map((c) => ({
          company: c.name,
          count: interviews.filter((i) => i.company.id === c.id).length,
        }))
        .filter((c) => c.count)
    const months = interviews.map((i) => (i.date || i.created_at).slice(0, 7))
    return [...new Set(months)]
      .sort()
      .map((month) => ({ month, total: months.filter((m) => m === month).length }))
  }
  if (area === 'admin') {
    if (action) {
      const item = interviews.find((i) => i.id === action)!
      item.publication_status = sub === 'approve' ? 'approved' : 'rejected'
      item.rejection_reason = body.reason || null
      return item
    }
    const items = experiences
      .map((i, n) => ({
        ...i,
        owner_name: names[n % names.length],
        owner_email: names[n % names.length].toLowerCase().replace(' ', '.') + '@example.invalid',
      }))
      .filter((i) => !f.status || i.publication_status === f.status)
    return { items, total: items.length }
  }
  if (key === 'saved')
    return experiences
      .filter((i) => saved.has(i.id))
      .map((interview) => ({ id: interview.id, interview, created_at: interview.created_at }))
  if (key === 'experiences') {
    if (sub === 'save') {
      if (method === 'delete') saved.delete(action)
      else saved.add(action)
      return {}
    }
    if (operation === 'answer') {
      if (method === 'put') answers.set(qid, body.answer_text)
      return { answer_text: answers.get(qid) || '' }
    }
    if (operation === 'evaluate') {
      answers.set(qid, body.answer_text)
      evaluated.set(qid, action)
    }
    const used = [...evaluated.values()].filter((v) => v === action).length
    const usage = { used, limit: 5, remaining: 5 - used }
    if (operation === 'evaluate') return { ...usage, evaluation }
    if (operation === 'evaluation') return evaluated.has(qid) ? evaluation : null
    if (sub === 'ai-usage') return usage
    return experiences.find((i) => i.id === action)
  }
  if (area === 'questions' || key === 'questions') {
    const list = interviews
      .filter((i) => area === 'questions' || i.publication_status === 'approved')
      .flatMap((i) =>
        i.rounds.flatMap((r) =>
          r.questions.map((q) => ({
            ...q,
            company_name: i.company.name,
            role: i.role,
            round_name: r.name,
            interview_type: i.interview_type,
            interview_mode: i.interview_mode,
            status: i.status,
          })),
        ),
      )
    const filtered = list.filter(
      (q) =>
        matches(q.question + ' ' + q.company_name + ' ' + q.role, f.q) &&
        matches(q.role, f.role) &&
        matches(q.round_name, f.round || f.round_name) &&
        (!f.company || q.company_name === f.company) &&
        (!f.category || q.category === f.category) &&
        (!f.status || q.status === f.status) &&
        (!f.difficulty || q.difficulty === f.difficulty) &&
        (!f.interview_type || q.interview_type === f.interview_type),
    )
    if (f.sort === 'oldest') filtered.reverse()
    if (area === 'questions') return filtered
    const { page = 1, page_size = 12 } = f
    return {
      items: filtered.slice((page - 1) * page_size, page * page_size),
      page,
      page_size,
      total: filtered.length,
    }
  }
  throw Error('Unavailable in demo mode')
}

// Only this adapter runs under /demo. Never forward demo activity to a server.
export const demoAdapter: AxiosAdapter = async (config) => {
  const data = structuredClone(respond(config))
  if (config.method !== 'get') void queryClient.invalidateQueries({ refetchType: 'none' })
  return { data, status: 200, statusText: 'OK', headers: {}, config }
}
