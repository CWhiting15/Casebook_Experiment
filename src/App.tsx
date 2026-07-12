import { AppChrome } from './components/AppChrome'
import { BoardScene } from './scene/BoardScene'

export default function App() {
  return (
    <main className="app-shell">
      <BoardScene />
      <AppChrome />
    </main>
  )
}
