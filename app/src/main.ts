import { createPinia } from 'pinia'
import { createApp } from 'vue'
import App from './App.vue'
import './styles/tailwind.css'
import './styles/app.css'

createApp(App).use(createPinia()).mount('#app')
