// Run with node --test tests/coaching.test.cjs. Render the real page without network access.
const test = require('node:test')
const assert = require('node:assert/strict')
const React = require('react')
const { renderToStaticMarkup } = require('react-dom/server')
const ts = require('typescript')
const fs = require('node:fs')
const path = require('node:path')
const source = fs.readFileSync(path.join(__dirname, '../src/pages/Coaching.tsx'), 'utf8')
const { outputText } = ts.transpileModule(source, {
  compilerOptions: {
    module: ts.ModuleKind.CommonJS,
    jsx: ts.JsxEmit.ReactJSX,
    target: ts.ScriptTarget.ES2020,
  },
})
function render(kind, roles) {
  const mocks = {
    '@/features/auth/AuthContext': { useAuth: () => ({ user: { id: 'test' } }) },
    '@/lib/api': {},
    '@/lib/examples': { examples: ['Zoho', 'Kovai.co', 'Freshworks'].map(name => [name, 'Chennai', 'Analyst']) },
    '@/lib/exampleReports': {},
    '@tanstack/react-query': {
      useQuery: ({ queryKey }) => ({ data: queryKey[0] === 'coachRoles' ? roles : [] }),
    },
  }
  const page = {}
  new Function('require', 'exports', outputText)((name) => mocks[name] || require(name), page)
  return renderToStaticMarkup(React.createElement(page.default, { kind }))
}
test('interview shows role, experience and question limit', () => {
  const html = render('sessions', ['Analyst'])
  for (const value of ['Analyst', 'Experience', 'Question limit', 'Start interview'])
    assert.ok(html.includes(value))
})
test('resume form accepts PDFs and discloses provider', () => {
  const html = render('resumes', ['Developer'])
  assert.match(html, /application\/pdf/)
  assert.match(html, /Groq/)
})
test('no roles disables submit', () => {
  assert.match(render('sessions', []), /disabled="">Start interview/)
})
