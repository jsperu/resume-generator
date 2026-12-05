import { createRouter, createWebHistory } from 'vue-router'
import EditorApp from '@/views/EditorApp.vue'
import LandingPage from '@/views/LandingPage.vue'

export const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/', name: 'landing', component: LandingPage },
    { path: '/app', name: 'app', component: EditorApp },
    { path: '/:pathMatch(.*)*', redirect: '/' },
  ],
  scrollBehavior() {
    return { top: 0 }
  },
})
