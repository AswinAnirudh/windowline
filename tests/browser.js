import assert from 'node:assert/strict'
import { once } from 'node:events'
import { chromium, expect } from '@playwright/test'
import { MongoMemoryServer } from 'mongodb-memory-server-core'
import { connect } from '../server/db.js'
import { createApp } from '../server/app.js'
import { seed } from '../scripts/fixtures.js'
import { mondayOf, shiftDay } from '../shared/calendar.js'

const mongo = await MongoMemoryServer.create()
let browser, db, server
try {
  db = await connect(mongo.getUri(), 'windowline_browser_test')
  const week = mondayOf()
  await seed(db.collection, week)
  server = createApp(db.collection).listen(0, '127.0.0.1')
  await once(server, 'listening')
  browser = await chromium.launch({
    channel: process.env.BROWSER_CHANNEL || undefined,
  })
  const page = await browser.newPage({
    viewport: { width: 1440, height: 1030 },
  })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto('http://127.0.0.1:' + server.address().port)
  const list = page.locator('.schedule')
  const dialog = page.getByRole('dialog')
  await expect(list.locator('.window-row')).toHaveCount(6)
  await expect(page.locator('.collision')).toHaveCount(1)
  if (process.env.CAPTURE_DEMO === '1') {
    await page.screenshot({ path: 'docs/calendar.png', fullPage: true })
  }
  await page.getByLabel('Search windows').fill('rotation')
  await expect(list.locator('.window-row')).toHaveCount(2)
  await page.getByLabel('Filter by service').selectOption('Identity')
  await expect(list.locator('.window-row')).toHaveCount(1)
  await page.getByLabel('Search windows').clear()
  await page.getByLabel('Filter by service').selectOption('')
  await list.getByRole('button', { name: /Gateway traffic shift/ }).click()
  const tuesday = shiftDay(week, 1)
  await dialog.getByLabel('Starts (UTC)').fill(tuesday + 'T15:00')
  await dialog.getByRole('button', { name: 'Save changes' }).click()
  await expect(
    page.getByText('No overlapping services this week.'),
  ).toBeVisible()
  await page.reload()
  await expect(list.getByRole('button', { name: /Gateway traffic shift/ }))
    .toContainText('15:00–16:00 UTC')
  const savedShift = await db.collection.findOne({ title: 'Gateway traffic shift' })
  assert.equal(savedShift.start.toISOString(), tuesday + 'T15:00:00.000Z')
  await expect(
    page.getByText('No overlapping services this week.'),
  ).toBeVisible()
  await page.getByRole('button', { name: 'Next week' }).click()
  await expect(page.getByText('No windows scheduled this week.')).toBeVisible()
  await page.getByRole('button', { name: 'Schedule window' }).click()
  await dialog.getByLabel('Change title').fill('Browser verification')
  await dialog.getByLabel('Change owner').fill('Demo owner')
  await dialog.getByLabel('Identity', { exact: true }).check()
  await dialog.getByRole('button', { name: 'Schedule window' }).click()
  await list.getByRole('button', { name: /Browser verification/ }).click()
  await dialog.getByRole('button', { name: 'Cancel window' }).click()
  await dialog.getByRole('button', { name: 'Confirm cancellation' }).click()
  await expect(list.getByText('Cancelled', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'This week' }).click()
  await expect(list.locator('.window-row')).toHaveCount(6)
  await page.setViewportSize({ width: 375, height: 812 })
  assert.equal(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
    true,
  )
  await list.getByRole('button', { name: /Queue worker rollout/ }).click()
  await expect(dialog.getByLabel('Change title')).toHaveValue(
    'Queue worker rollout',
  )
  await page.keyboard.press('Escape')
  await expect(dialog).toHaveCount(0)
  assert.deepEqual(errors, [])
  console.log(
    'Browser checks passed: filtering, rescheduling, conflict resolution, persistence, navigation, creation, cancellation and mobile editing.',
  )
} finally {
  await browser?.close()
  if (server) await new Promise((resolve) => server.close(resolve))
  await db?.client.close()
  await mongo.stop()
}
