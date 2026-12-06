// Exige o Vite local do CRM, configurado com a URL de demonstração abaixo.
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');

const app = 'http://127.0.0.1:4267';
const database = 'http://127.0.0.1:54321';
const demoUser = { id: 'demo-user', email: 'demo@example.test' };
const profile = { id: demoUser.id, nome: 'Marina', role: 'user', company_id: 'demo-company',
  permissions: { dashboard: true, chats: true, kanban: true, leads: true, calendar: true, settings: false },
  sp3_companies: { name: 'Clínica Demonstração' } };
const date = day => '2026-09-' + String(day).padStart(2, '0') + 'T15:00:00.000Z';
const amounts = [4500, 6000, 4000, 7500, 5500, 8500, 3500, 3100];
const saleEntryDays = [1, 4, 5, 9, 12, 14, 18, 20];
const proposalEntryDays = [1,1,2,3,3,3,5,6,6,8,9,11,12,13,13,15,17,18,18,19,20,22,23,24];
function entryDay(index) {
  if (index < saleEntryDays.length) return saleEntryDays[index];
  return proposalEntryDays[(index - saleEntryDays.length) % proposalEntryDays.length];
}
const leads = Array.from({ length: 56 }, (_, index) => ({
  id: index + 1, nome: 'Contato demonstrativo ' + (index + 1), telefone: 'demo-' + (index + 1),
  company_id: profile.company_id, contact_type: 'paciente', created_at: date(entryDay(index)),
  stage: index < 8 ? 'Fechado' : 'Em atendimento', stage_id: index < 8 ? 'won' : 'active',
  pipeline_id: 'demo-pipeline', ia_active: true, custom_fields: {},
}));
const sales = amounts.map((amount, index) => ({
  id: 'sale-' + index, lead_id: index + 1, closed_at: date(3 + index * 3), status: 'active',
  amount, closed_by_user_id: demoUser.id,
}));
const opportunities = Array.from({ length: 24 }, (_, index) => ({
  id: 'opportunity-' + index, lead_id: index + 9, status: 'open', amount: index === 23 ? 4800 : 3200,
  opened_at: date(proposalEntryDays[index] + 1), opened_at_source: 'recorded',
}));
const tables = {
  sp3chat: leads,
  sp3_renove_first_response: null, sp3_network_report: null,
  sp3_users: profile,
  sp3_companies: { onboarding_completed_at: date(1), feature_flags: {}, brand_config: null },
  sp3_lead_sales: sales, sp3_lead_opportunities: opportunities,
  sp3_pipeline_stages: [{ id: 'won', nome: 'Fechado', pipeline_id: 'demo-pipeline', is_won: true },
    { id: 'active', nome: 'Em atendimento', pipeline_id: 'demo-pipeline', is_won: false }],
  sp3_pipelines: { id: 'demo-pipeline' },
  sp3_dashboard_preferences: { widgets: ['activeConversations','proposals','sales','revenue','openValue',
    'averageTicket','total','conversion','revenueTrend','funnel','teamAttendance','teamSales'] },
  sp3_monthly_goal_revenue: 42600, sp3_commercial_monthly_goals: { amount: 65000 },
  sp3_dashboard_team: [{ user_id: demoUser.id, name: profile.nome }],
  sp3_dashboard_attendance: [{ user_id: demoUser.id, conversations: 38, messages: 92 }],
  check_subscription_status: { allowed: true, status: 'active' },
};

function luminance(cssColor) {
  const channels = cssColor.match(/[\d.]+/g).slice(0,3).map(channel => {
    const value = Number(channel) / 255;
    return value <= .04045 ? value / 12.92 : ((value + .055) / 1.055) ** 2.4;
  });
  return .2126 * channels[0] + .7152 * channels[1] + .0722 * channels[2];
}

async function validateSparklines(page) {
  const cards = page.locator('.crm-report-kpi');
  const expectedSales = new Intl.NumberFormat('pt-BR', {style:'currency',currency:'BRL'}).format(amounts[0]);
  for (const card of await cards.all()) {
    const label = await card.locator('.crm-report-kpi-label').innerText();
    const chart = card.locator('.report-spark');
    assert(await chart.isVisible(), label);
    const colors = await card.evaluate(element => ({
      surface: getComputedStyle(element).backgroundColor,
      texts: ['.crm-report-kpi-label','.report-spark-caption'].map(selector =>
        getComputedStyle(element.querySelector(selector)).color),
    }));
    for (const text of colors.texts) {
      const light = luminance(colors.surface);
      const dark = luminance(text);
      const contrast = (Math.max(light, dark) + .05) / (Math.min(light, dark) + .05);
      assert(contrast >= 4.5, label + ': contraste insuficiente para o texto');
    }
    assert.match(await chart.locator('.report-spark-caption').innerText(), /^Por dia de (entrada|abertura|fechamento)$/);
    const tooltips = await chart.locator('svg rect title').allTextContents();
    const values = tooltips.map(text => text.split(' · ').pop()).filter(text => text !== 'Sem base');
    assert(new Set(values).size > 1, label + ': curva sem variação no cenário de demonstração');
    if (label === 'Faturamento fechado') assert(values.includes(expectedSales));
    const box = await chart.boundingBox();
    const parent = await card.boundingBox();
    assert(box && parent && box.width > 0 && box.x >= parent.x && box.x + box.width <= parent.x + parent.width + 1, label);
  }
}

async function capture() {
  const mode = process.argv[2] || 'light';
  assert(['light','dark','mobile'].includes(mode));
  const output = process.argv[3] || path.resolve(__dirname, '../../assets/product/dashboard.jpg');
  if (mode !== 'light') assert(process.argv[3], 'Informe o arquivo de saída para esta prévia.');
  const browser = await chromium.launch({channel:'chrome'});
  try {
    const page = await browser.newPage({ viewport: mode === 'mobile' ? {width:390, height:844} : {width:1600, height:940},
      reducedMotion:'reduce', locale:'pt-BR', timezoneId:'America/Sao_Paulo', serviceWorkers:'block' });
    await page.clock.setFixedTime(new Date(date(29)));
    await page.addInitScript(theme => {
      localStorage.setItem('theme', theme);
      localStorage.setItem('sp3_active_tab', 'dashboard');
    }, mode === 'dark' ? 'dark' : 'light');
    await page.route('**/*', async route => {
      const url = new URL(route.request().url());
      if (url.origin === database) {
        const name = url.pathname.split('/').pop();
        const body = Object.hasOwn(tables, name) ? tables[name] : [];
        const length = Array.isArray(body) ? body.length : 1;
        return route.fulfill({json:body,headers:{
          'content-range': (length ? '0-' + (length-1) : '*') + '/' + length,
          'access-control-expose-headers':'content-range','access-control-allow-origin':'*',
          'access-control-allow-methods':'*','access-control-allow-headers':'*',
        }});
      }
      if (url.hostname === 'fonts.googleapis.com') {
        const css = [400,500,600,700,800].map(weight =>
          "@font-face{font-family:'Plus Jakarta Sans';font-weight:"+weight+";src:url("+app+"/demo-font-"+weight+".woff2)}").join('');
        return route.fulfill({body:css,contentType:'text/css'});
      }
      if (url.origin !== app) return route.abort();
      const font = url.pathname.match(/^\/demo-font-(400|500|600|700|800)\.woff2$/);
      if (font) return route.fulfill({body:await fs.readFile(path.resolve(__dirname,'../../fonts/plus-jakarta-sans-'+font[1]+'.woff2')),contentType:'font/woff2'});
      if (url.pathname === '/src/lib/supabase.ts') {
        const response = await route.fetch();
        const source = await response.text();
        assert(source.includes(database), 'Configure o Vite para o banco de demonstração.');
        const mock = `
          const demoUser = ${JSON.stringify(demoUser)};
          supabase.auth.getSession = async () => ({data:{session:{user:demoUser}}});
          supabase.auth.getUser = async () => ({data:{user:demoUser}});
          supabase.auth.onAuthStateChange = () => ({data:{subscription:{unsubscribe(){}}}});
          supabase.channel = () => {const c={on:()=>c,subscribe:()=>c,unsubscribe(){}};return c};
          supabase.removeChannel = async () => 'ok';
        `;
        return route.fulfill({response,body:source+mock});
      }
      if (url.pathname.startsWith('/api/')) return route.fulfill({json:{}});
      return route.continue();
    });
    await page.goto(app);
    const card = page.locator('.crm-report-kpi').filter({hasText:'Faturamento fechado'});
    await card.getByText(/42\.600,00/).waitFor();
    await page.evaluate(() => document.fonts.ready);
    await page.locator('.crm-report-kpi').last().evaluate(el => Promise.all(el.getAnimations().map(a=>a.finished)));
    assert.equal(await page.locator('.crm-report-kpi').count(),8);
    await page.getByRole('heading', {name:'Visão geral',exact:true}).waitFor();
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth > innerWidth),false);
    await validateSparklines(page);
    await page.screenshot({path:output,...(output.endsWith('.jpg') ? {quality:94} : {})});
    await card.focus();
    await page.keyboard.press('Enter');
    const close = page.getByRole('button', {name:'Fechar detalhes'});
    await close.waitFor();
    await close.click();
    await close.waitFor({state:'detached'});
    console.log('Captura salva e detalhe do indicador validado em '+output);
  } finally {await browser.close();}
}
capture().catch(error=>{console.error(error.message);process.exitCode=1;});
