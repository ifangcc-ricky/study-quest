import type { ComponentType } from 'react';
import { HashRouter, Routes, Route, NavLink, Navigate } from 'react-router-dom';
import VocabularySRS from './pages/VocabularySRS';
import IdiomSRS from './pages/IdiomSRS';
import ZhuyinForm from './pages/ZhuyinForm';

interface ToolItem {
  path: string;
  label: string;
  component: ComponentType;
}

// 未來新增第 3、第 4 個學習工具時，只需在 src/pages/ 放入檔案並加到此陣列即可
const TOOLS: ToolItem[] = [
  {
    path: '/vocabulary',
    label: '英文單字 SRS',
    component: VocabularySRS,
  },
  {
    path: '/idiom',
    label: '國文成語 SRS',
    component: IdiomSRS,
  },
  {
    path: '/zhuyin',
    label: '字音字形特訓',
    component: ZhuyinForm,
  },
];

function App() {
  return (
    <HashRouter>
      <div className="min-h-screen flex flex-col bg-slate-50">
        <header className="sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-slate-200 shadow-xs">
          <div className="max-w-5xl mx-auto px-4 h-14 flex items-center justify-between gap-4">
            <span className="font-extrabold text-lg tracking-tight text-slate-800 whitespace-nowrap">
              Study Quest
            </span>

            <nav className="flex items-center gap-1.5 overflow-x-auto">
              {TOOLS.map((tool) => (
                <NavLink
                  key={tool.path}
                  to={tool.path}
                  className={({ isActive }) =>
                    `px-3.5 py-1.5 rounded-lg text-sm font-semibold transition-colors whitespace-nowrap ${
                      isActive
                        ? 'bg-indigo-600 text-white shadow-xs'
                        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                    }`
                  }
                >
                  {tool.label}
                </NavLink>
              ))}
            </nav>
          </div>
        </header>

        <main className="flex-1">
          <Routes>
            {TOOLS.map(({ path, component: Component }) => (
              <Route key={path} path={path} element={<Component />} />
            ))}
            <Route path="/" element={<Navigate to={TOOLS[0].path} replace />} />
            <Route path="*" element={<Navigate to={TOOLS[0].path} replace />} />
          </Routes>
        </main>
      </div>
    </HashRouter>
  );
}

export default App;
