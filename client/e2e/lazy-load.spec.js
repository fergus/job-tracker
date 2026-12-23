import { test, expect } from './fixtures.js'

// After a deploy the old hashed chunks are gone and the server answers for them
// with index.html, which the browser refuses to run as a module.
async function loseChunk(page, consoleGuard, name) {
  consoleGuard.allow(/Failed to (load module script|fetch dynamically imported module)/)
  await page.route(`**/assets/${name}-*.js`, (route) =>
    route.fulfill({ contentType: 'text/html', body: '<!doctype html>' }))
}

test('Settings says so when it cannot load, and does not block search', async ({ page, consoleGuard }) => {
  await loseChunk(page, consoleGuard, 'SettingsPanel')
  await page.goto('/')
  await page.getByRole('button', { name: 'Open settings' }).click()
  await expect(page.getByText('Could not load Settings. Reload the page and try again.')).toBeVisible()

  await page.keyboard.press('Control+k')
  await expect(page.getByRole('dialog').or(page.getByRole('combobox')).or(page.getByRole('searchbox')).first()).toBeVisible()
})

test('the Pipeline says so when the board cannot load', async ({ page, consoleGuard }) => {
  await loseChunk(page, consoleGuard, 'KanbanBoard')
  await page.goto('/')
  await page.getByRole('button', { name: 'Pipeline', exact: true }).click()
  await expect(page.getByRole('alert').filter({ hasText: 'Could not load the board.' })).toBeVisible()
})
