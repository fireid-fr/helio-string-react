import { registerHooks } from 'node:module'
import { existsSync, readFileSync } from 'node:fs'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { dirname, resolve } from 'node:path'
import ts from 'typescript'

registerHooks({
  resolve(specifier, context, nextResolve) {
    if ((specifier.startsWith('./') || specifier.startsWith('../')) && context.parentURL) {
      const parentDir = dirname(fileURLToPath(context.parentURL))
      for (const ext of ['', '.ts', '.tsx']) {
        const candidate = resolve(parentDir, specifier + ext)
        if (existsSync(candidate) && (candidate.endsWith('.ts') || candidate.endsWith('.tsx'))) {
          return nextResolve(pathToFileURL(candidate).href, context)
        }
      }
    }
    return nextResolve(specifier, context)
  },
  load(url, context, nextLoad) {
    if (url.startsWith('file://') && (url.endsWith('.ts') || url.endsWith('.tsx'))) {
      const filePath = fileURLToPath(url)
      const source = readFileSync(filePath, 'utf8')
      const { outputText } = ts.transpileModule(source, {
        fileName: filePath,
        compilerOptions: {
          module: ts.ModuleKind.ESNext,
          target: ts.ScriptTarget.ES2023,
          jsx: ts.JsxEmit.ReactJSX,
          verbatimModuleSyntax: false,
        },
      })
      return {
        format: 'module',
        shortCircuit: true,
        source: outputText,
      }
    }
    return nextLoad(url, context)
  },
})
