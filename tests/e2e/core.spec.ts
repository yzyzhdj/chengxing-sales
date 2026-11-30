import { expect, test, type Page } from '@playwright/test';

async function login(page: Page, username = 'admin', password = 'Chengxing@2026') {
  await page.goto('/login');
  await page.getByLabel('账号', { exact: true }).fill(username);
  await page.getByLabel('密码', { exact: true }).fill(password);
  await page.getByRole('button', { name: /登\s*录/ }).click();
  await page.waitForURL('**/dashboard');
  await expect(page.getByRole('heading', { name: '数据看板', exact: true })).toBeVisible();
}

async function selectCustomer(page: Page, customerName: string) {
  await page.locator('#customerId').click();
  await page.locator('#customerId').fill(customerName);
  const option = page.locator('.ant-select-dropdown:visible .ant-select-item-option').filter({ hasText: customerName });
  await expect(option).toBeVisible();
  await option.click();
}

async function cleanupCustomer(page: Page, code: string) {
  const response = await page.request.get(`/api/customers?keyword=${encodeURIComponent(code)}&pageSize=100`);
  if (!response.ok()) return;
  const data = await response.json();
  const customer = data.items?.find((item: { code: string }) => item.code === code);
  if (!customer) return;
  const detailResponse = await page.request.get(`/api/customers/${customer.id}`);
  if (!detailResponse.ok()) return;
  const detail = await detailResponse.json();
  for (const order of detail.orders || []) await page.request.delete(`/api/orders/${order.id}`);
  for (const visit of detail.visits || []) await page.request.delete(`/api/visits/${visit.id}`);
  await page.request.delete(`/api/customers/${customer.id}`);
}

test('管理员登录后可查看完整销售看板', async ({ page }) => {
  await login(page);
  await expect(page.locator('.metric-card')).toHaveCount(5);
  await expect(page.getByRole('heading', { name: '近 6 个月签约趋势' })).toBeVisible();
  await expect(page.getByRole('heading', { name: '订单状态分布' })).toBeVisible();
  await expect(page.getByRole('heading', { name: '最近拜访' })).toBeVisible();
  await expect(page.getByRole('heading', { name: '待跟进客户' })).toBeVisible();
});

test('客户、订单、拜访全流程可通过页面完成', async ({ page }) => {
  const suffix = Date.now();
  const code = `E2E-C-${suffix}`;
  const orderNo = `E2E-O-${suffix}`;
  const customerName = `甘肃自动化验收科技有限公司${suffix}`;
  const visitContent = `自动化验收拜访 ${suffix}`;

  await login(page);
  try {
    await page.goto('/customers');
    await page.getByRole('button', { name: /新增客户/ }).click();
    await page.locator('#code').fill(code);
    await page.locator('#name').fill(customerName);
    await page.locator('#contactName').fill('验收联系人');
    await page.locator('#phone').fill('13900000000');
    await page.getByRole('button', { name: '创建客户', exact: true }).click();
    await expect(page.getByText('客户创建成功', { exact: true })).toBeVisible();

    await page.goto('/orders');
    await page.getByRole('button', { name: /新增订单/ }).click();
    await page.locator('#orderNo').fill(orderNo);
    await selectCustomer(page, customerName);
    await page.locator('#name').fill('智慧招采平台自动化验收项目');
    await page.locator('#amount').fill('268000');
    await page.locator('#status').press('Enter');
    await page.locator('.ant-select-dropdown:visible .ant-select-item-option').filter({ hasText: '已签约' }).click();
    await page.locator('#signDate').fill(new Date().toISOString().slice(0, 10));
    await page.locator('#signDate').press('Enter');
    await page.getByRole('button', { name: '创建订单', exact: true }).click();
    await expect(page.getByText('订单创建成功', { exact: true })).toBeVisible();

    await page.goto('/visits');
    await page.getByRole('button', { name: /新增拜访/ }).click();
    await selectCustomer(page, customerName);
    await page.locator('#contactName').fill('验收联系人');
    await page.locator('#content').fill(visitContent);
    await page.locator('#result').fill('客户确认方案，进入合同评审。');
    await page.getByRole('button', { name: '创建记录', exact: true }).click();
    await expect(page.getByText('拜访记录已创建', { exact: true })).toBeVisible();

    await page.goto('/customers');
    await page.getByPlaceholder('搜索客户编号、名称或联系人').fill(code);
    await page.getByPlaceholder('搜索客户编号、名称或联系人').press('Enter');
    await page.getByRole('link', { name: customerName, exact: true }).click();
    await expect(page).toHaveURL(/\/customers\/[a-z0-9]+$/);
    await expect(page.getByText(orderNo, { exact: true })).toBeVisible();
    await page.getByRole('tab', { name: /拜访记录/ }).click();
    await expect(page.getByText(visitContent, { exact: true })).toBeVisible();
  } finally {
    await cleanupCustomer(page, code);
  }
});

test('移动端使用卡片和抽屉导航且无页面横向溢出', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await login(page);
  await expect(page.getByRole('button', { name: '打开导航菜单' })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);

  await page.goto('/customers');
  await expect(page.locator('.record-card').first()).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);

  await page.getByRole('button', { name: '打开导航菜单' }).click();
  await expect(page.locator('.mobile-nav-drawer')).toBeVisible();
  await page.locator('.mobile-nav-drawer').getByText('订单管理', { exact: true }).click();
  await expect(page).toHaveURL(/\/orders$/);
});

test('768px 平板端看板与业务页面可正常使用', async ({ page }) => {
  await page.setViewportSize({ width: 768, height: 1024 });
  await login(page);
  await expect(page.getByRole('button', { name: '打开导航菜单' })).toBeVisible();
  await expect(page.locator('.metric-card')).toHaveCount(5);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);

  await page.goto('/orders');
  await expect(page.getByRole('heading', { name: '订单管理', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: /新增订单/ })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);
});
