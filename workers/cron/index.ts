// Worker agendado: dispara a sincronização periódica no Pages.
export default {
  async scheduled(_e: unknown, env: { APP_URL: string; CRON_SECRET: string }) {
    await fetch(`${env.APP_URL}/api/cron/sync`, { method: 'POST', headers: { 'x-cron-secret': env.CRON_SECRET } })
  },
}
