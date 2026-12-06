import { createRouter, createWebHistory } from 'vue-router'
import ChangelogPage from '@/views/ChangelogPage.vue'
import DocsPage from '@/views/DocsPage.vue'
import DownloadsPage from '@/views/DownloadsPage.vue'
import EditorApp from '@/views/EditorApp.vue'
import LandingPage from '@/views/LandingPage.vue'

export const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/', name: 'landing', component: LandingPage },
    { path: '/app', name: 'app', component: EditorApp },
    { path: '/downloads', name: 'downloads', component: DownloadsPage },
    { path: '/docs', name: 'docs', component: DocsPage },
    { path: '/changelog', name: 'changelog', component: ChangelogPage },
    { path: '/:pathMatch(.*)*', redirect: '/' },
  ],
  scrollBehavior(to) {
    if (to.hash) return { el: to.hash, behavior: 'smooth' }
    return { top: 0 }
  },
})
