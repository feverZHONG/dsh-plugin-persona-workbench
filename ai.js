import { ROUTES } from './lib/constants.js'
import { createWorkbenchRoutes } from './lib/web-routes.js'
import { runAiImport, runAiAssist, listAiModels } from './lib/ai-import.js'
import { runAudition } from './lib/audition.js'

/** Cordis plugin name for the optional AI drafting and audition component. */
export const name = 'persona-workbench-ai'

/** Host services this component needs before it activates. */
export const inject = ['webServer']

/** Register AI import, AI assist, model listing and draft audition routes. */
export function apply(ctx) {
  const { registerPostRoute } = createWorkbenchRoutes(ctx)
  registerPostRoute(ROUTES.aiImport, async (body, signal, onProgress, onDelta, onReasoning) => await runAiImport(ctx, body, { signal, onProgress, onDelta, onReasoning }), { ndjson: true })
  registerPostRoute(ROUTES.aiAssist, async (body, signal, onProgress, onDelta, onReasoning) => await runAiAssist(ctx, body, { signal, onProgress, onDelta, onReasoning }), { ndjson: true })
  registerPostRoute(ROUTES.audition, async (body, signal, onProgress, onDelta, onReasoning) => await runAudition(ctx, body, { signal, onProgress, onDelta, onReasoning }), { ndjson: true })
  registerPostRoute(ROUTES.aiModels, async () => await listAiModels(ctx), { includeState: false })
}
