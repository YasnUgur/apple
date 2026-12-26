import { expect, test } from '@playwright/test'

test('her sekme hatasız açılır', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error' && !/fonts\.(googleapis|gstatic)/.test(m.text())) errors.push(m.text())
  })

  await page.goto('./')
  await expect(page.getByRole('heading', { name: 'TUDAR' })).toBeVisible()

  for (const [tab, heading] of [
    ['Aylık', 'Aylık Finans'],
    ['Varlık', 'Varlıklar'],
    ['Piyasa', 'Piyasa'],
    ['Analiz', 'Analiz'],
    ['Mesai', 'Fazla Mesai'],
    ['Özet', 'TUDAR'],
  ]) {
    await page.getByRole('navigation').getByRole('button', { name: tab }).click()
    await expect(page.getByRole('heading', { name: heading, level: 1 })).toBeVisible()
  }
  expect(errors).toEqual([])
})

test('gelir, varlık ve borç girişi net varlığa doğru yansır ve yenilemeden sonra korunur', async ({
  page,
}) => {
  await page.goto('./')
  const nav = page.getByRole('navigation')

  await nav.getByRole('button', { name: 'Aylık' }).click()
  await page.getByPlaceholder('0').fill('1.250,50')
  await page.getByRole('button', { name: 'Gelir ekle' }).click()
  const amounts = await page.evaluate(() =>
    JSON.parse(localStorage.getItem('apple-finans-v1') ?? '{}').entries.map(
      (e: { amount: number }) => e.amount,
    ),
  )
  expect(amounts).toEqual([1250.5])

  await nav.getByRole('button', { name: 'Varlık' }).click()
  await page.getByPlaceholder('Örn. 3 çeyrek').fill('Banka')
  await page.getByPlaceholder('0').first().fill('10000')
  await page.getByRole('button', { name: 'Ekle', exact: true }).click()
  await page.getByPlaceholder('Örn. Bonus kart').fill('Kart')
  await page.getByPlaceholder('0').last().fill('2500')
  await page.getByRole('button', { name: 'Borç ekle' }).click()

  await nav.getByRole('button', { name: 'Özet' }).click()
  await expect(page.locator('.hero-metric .value')).toHaveText('₺7.500')

  await page.reload()
  await expect(page.locator('.hero-metric .value')).toHaveText('₺7.500')
})

test('gizlilik politikası sayfası yayında ve uygulamaya yönlendirilmez', async ({ page }) => {
  await page.goto('./')
  await expect(page.getByRole('heading', { name: 'TUDAR' })).toBeVisible()
  // Service worker etkinken de ayrı sayfa olarak açılmalı (index.html'e düşmemeli).
  await page.goto('./gizlilik.html')
  await expect(page.getByRole('heading', { name: 'Gizlilik Politikası', level: 1 })).toBeVisible()
  await expect(page.getByText('yalnızca kendi cihazınızda')).toBeVisible()
})
