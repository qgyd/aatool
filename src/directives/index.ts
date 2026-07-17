import type { App } from 'vue'
import vLoading from './vLoading'
import vClickOutside from './vClickOutside'
import vTooltip from './vTooltip'

export function registerDirectives(app: App) {
  app.directive('loading', vLoading)
  app.directive('click-outside', vClickOutside)
  app.directive('tooltip', vTooltip)
}
