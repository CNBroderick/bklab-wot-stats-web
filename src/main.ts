import { createApp } from 'vue'
import { createPinia } from 'pinia'
import { createRouter, createWebHistory, createWebHashHistory } from 'vue-router'
import ui from '@nuxt/ui/vue-plugin'
import app from './app.vue'
import { update_metadata } from './app/seo'
import local_files from './pages/local-files.vue'
import plugin_guide from './pages/plugin-guide.vue'
import dashboard from './pages/dashboard.vue'
import plugin_history from './pages/plugin-history.vue'
import feedback_square from './pages/feedback-square.vue'
import './app/styles/main.css'

import { online, take_ticket } from './data/cloud'
take_ticket()
if (online && /^#\/(overview|vehicles|maps|records|economy|import|battle\/\d+)(\?|$)/.test(location.hash)) {
  history.replaceState(null, '', location.hash.slice(1))
}
const router = createRouter({
  history: online ? createWebHistory() : createWebHashHistory(),
  routes: [
    online ? { path: '/', component: dashboard } : { path: '/', redirect: '/overview' },
    ...(online
      ? [
          { path: '/local-files', component: local_files },
          { path: '/plugin', component: plugin_guide },
          { path: '/changelog', component: plugin_history },
          { path: '/feedback/:suggestion?', component: feedback_square },
        ]
      : []),
    ...['overview', 'vehicles', 'maps', 'records', 'economy', 'import', 'battle/:id'].map((path) => ({
      path: '/' + path,
      component: dashboard,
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
