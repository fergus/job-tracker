import { test, expect } from './fixtures.js'
import { gotoPipeline, seedApp } from './helpers.js'

// The suite shares one in-memory DB, so each test uses its own company name and
// removes the record it made.
async function openPanel(page, company) {
  await page.getByRole('button', { name: `${company} Engineer` }).click()
  const dialog = page.getByRole('dialog', { name: new RegExp(company) })
  await expect(dialog).toBeVisible()
  return dialog
}

const getApp = async (request, id) => (await request.get(`/api/applications/${id}`)).json()

test('editing the salary on an existing record saves it, and clearing it clears it', async ({ page, request }) => {
  const app = await seedApp(request, { company_name: 'SalaryEditCo', role_title: 'Engineer', stage: 'applied' })
  await gotoPipeline(page)
  const dialog = await openPanel(page, 'SalaryEditCo')
  const min = dialog.locator('label:has-text("Min Salary") + input')
  const max = dialog.locator('label:has-text("Max Salary") + input')
  const save = dialog.getByRole('button', { name: /^Save/ })

  await min.fill('100000')
  await max.fill('120000')
  await save.click()
  await expect.poll(async () => (await getApp(request, app.id)).salary_min).toBe(100000)
  expect((await getApp(request, app.id)).salary_max).toBe(120000)

  await min.fill('')
  await save.click()
  await expect.poll(async () => (await getApp(request, app.id)).salary_min).toBeNull()
  expect((await getApp(request, app.id)).salary_max).toBe(120000)

  await request.delete(`/api/applications/${app.id}`)
})

test('a card keeps its attachment icon after a stage change', async ({ page, request }) => {
  const app = await seedApp(request, { company_name: 'IconKeepCo', role_title: 'Engineer', stage: 'applied' })
  await request.post(`/api/applications/${app.id}/attachments`, {
    multipart: { files: { name: 'cv.txt', mimeType: 'text/plain', buffer: Buffer.from('cv') } },
  })
  await gotoPipeline(page)
  const icon = page.getByRole('button', { name: 'IconKeepCo Engineer' }).getByTitle('1 attachment')
  await expect(icon).toHaveCount(1)

  const dialog = await openPanel(page, 'IconKeepCo')
  await dialog.getByRole('button', { name: 'responded', exact: true }).click()
  // The card moving columns shows the refreshed record has landed on the board.
  const moved = page.getByTestId('well-responded').first().locator('[role="button"]', { hasText: 'IconKeepCo' })
  await expect(moved).toHaveCount(1)
  await expect(moved.getByTitle('1 attachment')).toHaveCount(1)

  await request.delete(`/api/applications/${app.id}`)
})

test('a reconnect keeps the linked people in an open panel and then refreshes them', async ({ page, request }) => {
  const app = await seedApp(request, { company_name: 'ReconnectCo', role_title: 'Engineer', stage: 'applied' })
  const link = async (name) => {
    const person = await (await request.post('/api/contacts', { data: { name } })).json()
    await request.post(`/api/contacts/${person.id}/links`, { data: { application_id: app.id } })
    return person
  }
  const first = await link('Reconnect Rhea')

  await page.addInitScript(() => {
    const Native = window.EventSource
    window.EventSource = class extends Native {
      constructor(...args) {
        super(...args)
        window.__stream = this
      }
    }
  })
  await gotoPipeline(page)
  const dialog = await openPanel(page, 'ReconnectCo')
  await expect(dialog.getByRole('button', { name: 'Open Reconnect Rhea' })).toBeVisible()

  // Linked while "disconnected". Holding the detail response separates what the
  // list refetch does to the panel from what the full record does.
  const second = await link('Reconnect Sam')
  let release
  const held = new Promise((resolve) => { release = resolve })
  await page.route(`**/api/applications/${app.id}`, async (route) => {
    await held
    await route.continue()
  })
  const listed = page.waitForResponse((r) => new URL(r.url()).pathname === '/api/applications')
  await page.evaluate(() => window.__stream.onopen())
  await listed
  await page.waitForTimeout(200)
  await expect(dialog.getByRole('button', { name: 'Open Reconnect Rhea' })).toBeVisible()

  release()
  await expect(dialog.getByRole('button', { name: 'Open Reconnect Sam' })).toBeVisible()

  await page.unrouteAll({ behavior: 'wait' })
  await request.delete(`/api/applications/${app.id}`)
  for (const p of [first, second]) await request.delete(`/api/contacts/${p.id}`)
})

test('saving another field keeps a salary set elsewhere while the panel was open', async ({ page, request }) => {
  const app = await seedApp(request, { company_name: 'SalaryRemoteCo', role_title: 'Engineer', stage: 'applied' })
  await gotoPipeline(page)
  const dialog = await openPanel(page, 'SalaryRemoteCo')
  const min = dialog.locator('label:has-text("Min Salary") + input')
  const max = dialog.locator('label:has-text("Max Salary") + input')
  await max.fill('150000')

  await request.put(`/api/applications/${app.id}`, { data: { salary_min: 100000, salary_max: 120000 } })
  // The untouched box follows the change; the one being edited keeps the edit.
  await expect(min).toHaveValue('100000')
  await expect(max).toHaveValue('150000')

  await dialog.getByRole('button', { name: /^Save/ }).click()
  await expect.poll(async () => (await getApp(request, app.id)).salary_max).toBe(150000)
  expect((await getApp(request, app.id)).salary_min).toBe(100000)

  await request.delete(`/api/applications/${app.id}`)
})

test('a salary the browser cannot read is refused rather than cleared', async ({ page, request }) => {
  const app = await seedApp(request, { company_name: 'SalaryRangeCo', role_title: 'Engineer', stage: 'applied' })
  await request.put(`/api/applications/${app.id}`, { data: { salary_min: 100000 } })
  await gotoPipeline(page)
  const dialog = await openPanel(page, 'SalaryRangeCo')
  const min = dialog.locator('label:has-text("Min Salary") + input')
  await expect(min).toHaveValue('100000')

  await min.press('End')
  await min.pressSequentially('-120000')
  await dialog.getByRole('button', { name: /^Save/ }).click()
  await expect(page.getByText('Salary must be a single number.')).toBeVisible()
  expect((await getApp(request, app.id)).salary_min).toBe(100000)

  await request.delete(`/api/applications/${app.id}`)
})

test('a slow detail response does not put an old stage back in the panel', async ({ page, request }) => {
  const app = await seedApp(request, { company_name: 'SlowDetailCo', role_title: 'Engineer', stage: 'applied' })
  await gotoPipeline(page)

  // Hold the first detail response, fetched while the record is still Applied.
  let release
  const held = new Promise((resolve) => { release = resolve })
  let captured
  const fetched = new Promise((resolve) => { captured = resolve })
  let first = true
  await page.route(`**/api/applications/${app.id}`, async (route) => {
    if (route.request().method() !== 'GET' || !first) return route.continue()
    first = false
    const response = await route.fetch()
    captured()
    await held
    await route.fulfill({ response })
  })
  const dialog = await openPanel(page, 'SlowDetailCo')
  await fetched

  await dialog.getByRole('button', { name: 'responded', exact: true }).click()
  const responded = dialog.getByRole('button', { name: 'responded', exact: true })
  await expect(responded).toHaveAttribute('aria-pressed', 'true')

  const late = page.waitForResponse((r) => r.request().method() === 'GET' && r.url().endsWith(`/api/applications/${app.id}`))
  release()
  await late
  await page.waitForTimeout(200)
  await expect(responded).toHaveAttribute('aria-pressed', 'true')

  await page.unrouteAll({ behavior: 'wait' })
  await request.delete(`/api/applications/${app.id}`)
})
