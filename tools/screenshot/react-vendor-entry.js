/**
 * Entry of the dev-only harness vendor bundle (see react-vendor.mjs).
 *
 * It recreates the globals the React 18 UMD files used to provide, so the
 * harness page and its fake module loader keep working unchanged on React 19.
 */
import React from 'react'
import * as ReactDOM from 'react-dom'
import * as ReactDOMClient from 'react-dom/client'
import * as JsxRuntime from 'react/jsx-runtime'

window.React = React
// React 18's UMD `react-dom` exposed createRoot on the same global; React 19
// keeps it under `react-dom/client`, so merge the two like the old page saw it.
window.ReactDOM = Object.assign({}, ReactDOM, ReactDOMClient)
window.__DSH_JSX_RUNTIME = JsxRuntime
