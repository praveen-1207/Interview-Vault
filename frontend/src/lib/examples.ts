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
]
export const examples: Scenario[] = [
  [
    'Zoho',
    'Chennai',
    'Backend Developer',
    'a CRM contact import',
    'How would you stop a retried import from creating duplicate contacts?',
    'I would store an import ID and row number under a unique constraint and upsert each row.',
    'What happens if row 500 fails?',
    'Commit in small batches, record failed rows and safely retry the last batch.',
  ],
  [
    'Kovai.co',
    'Coimbatore',
    'Frontend Developer',
    'a documentation search page',
    'Why might a search page show results for an older query?',
    'An earlier network request may finish last. I would abort it and ignore stale responses.',
    'How would you test it?',
    'Delay the first response in a browser test and verify that only the second query appears.',
  ],
  [
    'Freshworks',
    'Chennai',
    'Data Analyst',
    'a ticket resolution dashboard',
    'How would you measure first response time?',
    'Subtract ticket creation time from the first human reply and report the median by priority.',
    'What about unanswered tickets?',
    'Report their count and age separately so the median does not hide the backlog.',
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
  ],
  [
    'Ramco Systems',
    'Chennai',
    'QA Automation Engineer',
    'a payroll calculator',
    'Which boundary cases would you test for payroll?',
    'I would cover zero attendance, mid-month joining, leap days and rounding at each slab.',
    'How do you verify the expected output?',
    'Use independently reviewed examples and reconcile totals against the itemised payslip.',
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
  ],
  [
    'ELGi Equipments',
    'Coimbatore',
    'Machine Learning Engineer',
    'compressor maintenance alerts',
    'How would you prevent leakage when predicting equipment failures?',
    'Use only data available before the prediction and split train and test sets by time.',
    'How do you evaluate rare failures?',
    'Compare precision, recall and warning lead time at an agreed alert budget.',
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

export const interviews = examples.map(([name, city, role, project, q1, a1, q2, a2], i) => {
  const created_at = ago(i * 11 + 1)
  const id = 'sample-' + i
  const difficulty = ['medium', 'easy', 'hard'][i % 3]
  const status = ['in_progress', 'waiting', 'selected', 'rejected', 'selected'][i % 5]
  const publication_status = ['approved', 'pending_review', 'draft', 'approved', 'rejected'][i % 5]
  const prompts = [
    ['Technical discussion', 'technical', q1, a1],
    ['Technical discussion', 'technical', q2, a2],
    [
      'Managerial round',
      'behavioral',
      'How would you explain your work on ' + project + ' to a new teammate?',
      'I would demonstrate ' +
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
    interview_type: 'technical',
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
    rounds: ['Technical discussion', 'Managerial round'].map((round, r) => {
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
})
