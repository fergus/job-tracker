import { test, expect } from './fixtures.js'
import { gotoPipeline, seedApp } from './helpers.js'

// Every v-html surface renders through renderMarkdown(). These assert on the
// sanitised DOM rather than on whether a payload ran: the CSP blocks inline
// script too, so "nothing executed" would pass with no sanitiser at all.
const PAYLOAD = [
  '| Skill | Level |',
  '| --- | --- |',
  '| SQL | high |',
  '',
  '```',
  'const a = 1',
  '```',
  '',
  '- outer',
  '  - inner',
  '',
  '<script>window.__pwned = true</script>',
  '<img src="/logo.svg" alt="probe" onload="window.__pwned = true" onerror="window.__pwned = true">',
  '',
  '[bad link](javascript:window.__pwned=true)',
].join('\n')

// Chromium reports the onload/onerror attributes while DOMPurify parses the raw
// payload into its inert document: a bare DOMParser call logs the same thing and
// runs nothing. Allowing it is why the DOM assertions below carry the proof.
const INERT_PARSE_REPORT = /inline event handler violates .*script-src-attr/

async function expectSafeMarkdown(surface) {
  await expect(surface.locator('table td').first()).toHaveText('SQL')
  await expect(surface.locator('pre code')).toContainText('const a = 1')
  await expect(surface.locator('ul ul li')).toHaveText('inner')
  await expect(surface.locator('img[alt="probe"]')).toHaveCount(1)
  await expect(surface.locator('script, [onload], [onerror], a[href^="javascript:" i]')).toHaveCount(0)
}

test('stage notes, job description and generated preview are sanitised', async ({ page, request, consoleGuard }) => {
  consoleGuard.allow(INERT_PARSE_REPORT)
  const app = await seedApp(request, {
    company_name: 'SanitizeCo',
    role_title: 'Engineer',
    stage: 'applied',
    job_description: PAYLOAD,
  })
  await request.post(`/api/applications/${app.id}/notes`, {
    data: { stage: 'applied', content: PAYLOAD },
  })
  await page.route('**/api/applications/*/generate', (route) =>
    route.fulfill({ json: { text: PAYLOAD } }),
  )

  await gotoPipeline(page)
  await page.getByRole('button', { name: 'SanitizeCo Engineer' }).click()
  const dialog = page.getByRole('dialog', { name: /SanitizeCo/ })

  await expectSafeMarkdown(dialog.getByLabel('Edit note', { exact: true }))
  await expectSafeMarkdown(dialog.getByLabel('Edit job description'))

  await dialog.locator('summary', { hasText: 'Generate' }).click()
  await dialog.getByRole('button', { name: 'Generate', exact: true }).click()
  await expectSafeMarkdown(dialog.locator('div.prose', { hasText: 'bad link' }).last())

  await request.delete(`/api/applications/${app.id}`)
})

test('contact interaction notes are sanitised', async ({ page, request, consoleGuard }) => {
  consoleGuard.allow(INERT_PARSE_REPORT)
  const app = await seedApp(request, {
    company_name: 'SanitizeContactCo',
    role_title: 'Engineer',
    stage: 'interested',
  })
  const contact = await request
    .post('/api/contacts', { data: { name: 'Sam Sanitize', contact_role: 'recruiter' } })
    .then((r) => r.json())
  await request.post(`/api/contacts/${contact.id}/links`, { data: { application_id: app.id } })
  await request.post(`/api/contacts/${contact.id}/notes`, { data: { content: PAYLOAD } })

  await gotoPipeline(page)
  await page.getByRole('button', { name: 'SanitizeContactCo Engineer' }).click()
  await page.getByRole('button', { name: 'Open Sam Sanitize' }).click()
  const dialog = page.getByRole('dialog', { name: 'Contact: Sam Sanitize' })

  await expectSafeMarkdown(dialog.locator('div.prose'))

  await request.delete(`/api/contacts/${contact.id}`)
  await request.delete(`/api/applications/${app.id}`)
})
