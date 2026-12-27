import { createApp, type Component } from 'vue'
import { createPinia } from 'pinia'
import { createRouter, createWebHistory, createWebHashHistory } from 'vue-router'
import ui from '@nuxt/ui/vue-plugin'
import app from './app.vue'
import { update_metadata } from './app/seo'
import local_files from './pages/local-files.vue'
import consumables_page from './pages/consumables.vue'
import vehicle_filter from './pages/vehicle-filter.vue'
import plugin_guide from './pages/plugin-guide.vue'
import cloud_panel from './pages/cloud-panel.vue'
import dashboard from './pages/dashboard.vue'
import plugin_history from './pages/plugin-history.vue'
import status_page from './pages/status.vue'
import marks from './pages/marks.vue'
import rankings from './pages/rankings.vue'
import players from './pages/players.vue'
import feedback_square from './pages/feedback-square.vue'
import './app/styles/main.css'

import { online, take_ticket } from './data/cloud'
take_ticket()
if (online && /^#\/(overview|vehicles|maps|records|economy|import|battle\/\d+)(\?|$)/.test(location.hash)) {
  history.replaceState(null, '', location.hash.slice(1))
}
const workspace: Record<string, Component> = online
  ? { default: dashboard, cloud: cloud_panel }
  : { default: dashboard }
const router = createRouter({
  history: online ? createWebHistory() : createWebHashHistory(),
  routes: [
    online ? { path: '/', components: workspace } : { path: '/', redirect: '/overview' },
    ...(online
      ? [
          {
            path: '/players/:player_id?',
            name: 'players',
            components: { default: players, cloud: cloud_panel },
          },
          { path: '/status', component: status_page },
          { path: '/marks', component: marks },
          { path: '/rankings', component: rankings },
          { path: '/login', components: { cloud: cloud_panel } },
          { path: '/local-files', component: local_files },
          { path: '/consumables', component: consumables_page },
          { path: '/consumables-changelog', component: plugin_history, props: { consumables: true } },
          { path: '/vehicle-filter', component: vehicle_filter },
          { path: '/plugin', component: plugin_guide },
          { path: '/vehicle-filter-changelog', component: plugin_history, props: { vehicle: true } },
          { path: '/web-changelog', component: plugin_history, props: { web: true } },
          { path: '/changelog', component: plugin_history },
          { path: '/feedback/:suggestion?', component: feedback_square },
        ]
      : []),
    ...['overview', 'vehicles', 'maps', 'records', 'economy', 'import', 'battle/:id'].map((path) => ({
      path: '/' + path,
      components: workspace,
    })),
    { path: '/:pathMatch(.*)*', redirect: '/overview' },
  ],
  scrollBehavior: () => ({ top: 0 }),
})
if (online)
  router.afterEach((to, _, failure) => {
    if (!failure) update_metadata(to.path)
  })
const application = createApp(app).use(createPinia()).use(router).use(ui)
router.isReady().then(() => application.mount('#app'))
