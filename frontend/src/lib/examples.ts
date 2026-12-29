import type { InterviewType, QuestionCategory } from '@/types'
// Fictional scenarios for practice, independent of any employer's hiring process.
// Company, location, role, project, interview question, answer, follow-up, answer.
type Scenario = [
  company: string,
  city: string,
  role: string,
  project: string,
  question: string,
  answer: string,
  followUp: string,
  reply: string,
  interviewType: InterviewType,
  firstTopic: QuestionCategory,
  followUpTopic: QuestionCategory,
]
export const examples: Scenario[] = [
  [
    'Zoho',
    'Chennai',
    'Backend Developer',
    'a CRM contact import',
    'How would you implement a database upsert to prevent duplicate contacts during a retried import?',
    'I would store an import ID and row number under a unique constraint and upsert each row.',
    'What happens if row 500 fails?',
    'Commit in small batches, record failed rows and safely retry the last batch.',
    'coding',
    'coding',
    'system_design',
  ],
  [
    'Kovai.co',
    'Coimbatore',
    'Frontend Developer',
    'a documentation search page',
    'How would you code a search page so an older response cannot overwrite newer results?',
    'An earlier network request may finish last. I would abort it and ignore stale responses.',
    'How would you test it?',
    'Delay the first response in a browser test and verify that only the second query appears.',
    'coding',
    'coding',
    'technical',
  ],
  [
    'Freshworks',
    'Chennai',
    'Data Analyst',
    'a ticket resolution dashboard',
    'How would you measure first response time?',
    'Subtract ticket creation time from the first human reply and report the median by priority.',
    'If 18 of 120 tickets have no reply, what percentage is unanswered?',
    '18 divided by 120 is 0.15, so 15% are unanswered. I report their age separately.',
    'hr',
    'technical',
    'aptitude',
  ],
  [
    'TVS Motor Company',
    'Hosur',
    'Embedded Software Engineer',
    'a battery temperature monitor',
    'How do you distinguish a faulty sensor from overheating?',
    'Compare readings with a second sensor, valid ranges and recent trends.',
    'What would you do with unreliable readings?',
    'Enter the defined safe state and log the diagnostic code for inspection.',
    'technical',
    'technical',
    'technical',
  ],
  [
    'Ramco Systems',
    'Chennai',
    'QA Automation Engineer',
    'a payroll calculator',
    'Which boundary cases would you test for payroll?',
    'I would cover zero attendance, mid-month joining, leap days and rounding at each slab.',
    'A monthly salary is Rs 30,000 for 30 days. What is the prorated pay for 27 days?',
    'The daily rate is Rs 1,000. Multiplying by 27 gives Rs 27,000 before deductions.',
    'hr',
    'technical',
    'aptitude',
  ],
  [
    'Karur Vysya Bank',
    'Karur',
    'Java Developer',
    'a transfer ledger',
    'How do you keep debit and credit entries consistent?',
    'Write both entries inside one database transaction with a shared transfer ID.',
    'How would you handle a timeout after commit?',
    'Look up the original transfer ID before retrying and return the stored result.',
    'technical',
    'system_design',
    'technical',
  ],
  [
    'ELGi Equipments',
    'Coimbatore',
    'Machine Learning Engineer',
    'compressor maintenance alerts',
    'How would you prevent leakage when predicting equipment failures?',
    'Use only data available before the prediction and split train and test sets by time.',
    'A model flags 40 failures. Only 30 are real. What is its precision?',
    'Precision is 30 divided by 40, or 75%. I would also check recall for missed failures.',
    'other',
    'technical',
    'aptitude',
  ],
  [
    'Sundaram Finance',
    'Chennai',
    'Business Analyst',
    'a loan application workflow',
    'How would you document a manual approval process?',
    'Interview branch staff, map decisions and record exceptions with example cases.',
    'How do you resolve conflicting requirements?',
    'Walk stakeholders through anonymised examples and agree on acceptance criteria.',
    'managerial',
    'other',
    'behavioral',
  ],
  [
    'Chargebee',
    'Chennai',
    'DevOps Engineer',
    'a subscription billing service',
    'How would you deploy a new billing worker?',
    'Canary the worker on a small queue and compare errors and processing lag.',
    'Which metric would trigger a rollback?',
    'A rise in duplicate invoices would pause processing immediately for reconciliation.',
    'managerial',
    'system_design',
    'technical',
  ],
  [
    'Ashok Leyland',
    'Hosur',
    'Data Engineer',
    'a fleet telemetry pipeline',
    'How would you process late GPS events?',
    'Partition by vehicle and event time and use a watermark for late arrivals.',
    'How do you handle data arriving after the watermark?',
    'Keep late events in a separate table and recompute affected windows in a backfill.',
    'other',
    'system_design',
    'technical',
  ],
  [
    'Matrimony.com',
    'Chennai',
    'UX/UI Designer',
    'a mobile profile editor',
    'How would you improve a lengthy registration form?',
    'Group related fields, explain why each is needed and allow users to save progress.',
    'What would you measure?',
    'Track completion by step, validation errors and time to complete in usability tests.',
    'hr',
    'other',
    'behavioral',
  ],
  [
    'Tamilnad Mercantile Bank',
    'Thoothukudi',
    'Android Developer',
    'a mobile statement viewer',
    'How would you handle screen rotation during a download?',
    'Keep request state in a ViewModel and collect it from the active screen.',
    'How would you avoid displaying stale information?',
    'Show the last refresh time and explicitly label cached results.',
    'technical',
    'coding',
    'technical',
  ],
  [
    'Intellect Design Arena',
    'Chennai',
    'Cloud Engineer',
    'a reporting service',
    'How would you prepare for end-of-month traffic?',
    'Load-test with expected volumes and scale workers against queue depth.',
    'What if the database reaches capacity first?',
    'Bound worker concurrency and queue large reports to avoid exhausting connections.',
    'other',
    'system_design',
    'technical',
  ],
  [
    'Kaar Technologies',
    'Chennai',
    'Product Manager',
    'an inventory reconciliation tool',
    'How would you prioritise missing inventory features?',
    'Rank problems by frequency and cost, then estimate effort with the engineering team.',
    'How do you know the change helped?',
    'Compare reconciliation time and unresolved discrepancies for a pilot warehouse.',
    'managerial',
    'other',
    'behavioral',
  ],
  [
    'CAMS',
    'Chennai',
    'Python Developer',
    'a statement processing job',
    'How would you process a CSV larger than memory?',
    'Read one row at a time with a generator and write validated rows in batches.',
    'What if the file contains malformed dates?',
    'Quarantine those rows with line numbers and report the failure count.',
    'coding',
    'coding',
    'technical',
  ],
]

export const names = [
  'Kavin Selvam',
  'Nila Murugan',
  'Yazhini Kumar',
  'Aravind Ramanathan',
  'Gayathri Rajan',
  'Senthil Subramanian',
  'Deepika Ganesan',
  'Vignesh Saravanan',
  'Tharun Sundaram',
  'Abirami Balaji',
  'Revathi Selvam',
  'Sakthi Murugan',
  'Harini Kumar',
  'Karthik Ramanathan',
  'Priya Rajan',
]

export function ago(days: number) {
  const date = new Date()
  date.setDate(date.getDate() - days)
  return date.toISOString()
}

export const sampleFeedback =
  '## Score\n8/10 (illustrative)\n## Suggested Improvements\nAdd a specific failure case, how you tested it and the measurable outcome.'

export const interviews = examples.map(
  ([name, city, role, project, q1, a1, q2, a2, interviewType, firstTopic, followUpTopic], i) => {
    const created_at = ago(i * 11 + 1)
    const id = 'sample-' + i
    // Each interview type has one scenario at each difficulty, with three questions each.
    const difficulty = ['medium', 'easy', 'hard'][
      examples.slice(0, i).filter((scenario) => scenario[8] === interviewType).length % 3
    ]
    const status = ['in_progress', 'waiting', 'selected', 'rejected', 'selected'][i % 5]
    const publication_status = ['approved', 'pending_review', 'draft', 'approved', 'rejected'][
      i % 5
    ]
    const finalRound = interviewType === 'hr' ? 'HR round' : 'Managerial round'
    const firstRound = interviewType === 'coding' ? 'Coding round' : 'Technical discussion'
    const prompts = [
      [firstRound, firstTopic, q1, a1],
      [firstRound, followUpTopic, q2, a2],
      [
        finalRound,
        interviewType === 'hr' ? 'hr' : 'behavioral',
        interviewType === 'hr'
          ? 'Why are you interested in the ' + role + ' position at ' + name + '?'
          : 'How would you explain your work on ' + project + ' to a new teammate?',
        interviewType === 'hr'
          ? 'My work on ' +
            project +
            ' helped me see how this role can improve everyday customer experiences. I want to build on that experience with your team.'
          : 'I would demonstrate ' +
            project +
            ' with one real-world example, then ask the team to consider this case: ' +
            q2,
      ],
    ]
    return {
      id,
      user_id: 'candidate',
      company: { id: 'company-' + i, name },
      role,
      created_at,
      updated_at: created_at,
      date: created_at.slice(0, 10),
      status,
      difficulty,
      publication_status,
      interview_type: interviewType,
      interview_mode: ['video', 'offline', 'online'][i % 3],
      experience_description:
        city +
        ' · Tamil Nadu. We discussed ' +
        project +
        '. I sketched the workflow and explained possible failures. Next time I will bring a concrete test result.',
      publish_consent: publication_status !== 'draft',
      public_identity: 'username',
      rejection_reason:
        publication_status === 'rejected'
          ? 'Remove identifying details from the project description.'
          : null,
      published_at: publication_status === 'approved' ? created_at : null,
      reviewed_at: null,
      rounds: [firstRound, finalRound].map((round, r) => {
        const round_id = id + '-r' + r
        return {
          id: round_id,
          interview_id: id,
          name: round,
          created_at,
          questions: prompts
            .filter(([title]) => title === round)
            .map(([, category, question, user_answer], j) => ({
              id: round_id + '-q' + j,
              round_id,
              question,
              user_answer,
              category,
              difficulty,
              created_at,
              order_index: j,
              ai_answer:
                r === 0 && j === 0
                  ? sampleFeedback + '\n## Improved Sample Answer\n' + a1 + ' ' + a2
                  : null,
            })),
        }
      }),
    }
  },
)
