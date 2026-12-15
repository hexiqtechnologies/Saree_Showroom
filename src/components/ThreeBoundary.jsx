import { Component } from 'react'
// Any render or WebGL failure inside a 3D scene falls back to a static view instead of blanking the page.
export default class ThreeBoundary extends Component {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  componentDidCatch(e) { console.warn('3D scene unavailable, showing static view:', e?.message) }
  render() { return this.state.failed ? this.props.fallback : this.props.children }
}
