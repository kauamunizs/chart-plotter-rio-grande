/** Ponto de entrada do Chart Plotter — Rio Grande. */

import { App } from './ui/app.js'

const root = document.querySelector('#app')
window.plotter = new App(root)
