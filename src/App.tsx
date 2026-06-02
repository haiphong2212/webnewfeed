import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Newspaper, Sparkles } from 'lucide-react';
import Sidebar from './components/Sidebar';
import NewsPanel from './components/NewsPanel';
import ChatPanel from './components/ChatPanel';
import type { Article, User } from './types';
import { userService } from './services/api';
import './App.css';

const userStorageKey = 'newfeed.currentUser';

const createUserId = () =>
  `user_${Math.random().toString(36).slice(2, 8)}_${Date.now().toString(36)}`;

export default function App() {
  const [currentUser, setCurrentUser] = useState<User | null>(() => {
    const stored = localStorage.getItem(userStorageKey);
    return stored ? (JSON.parse(stored) as User) : null;
  });
  const [name, setName] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [selectedArticle, setSelectedArticle] = useState<Article | null>(null);

  const userInitial = useMemo(
    () => currentUser?.display_name.trim().charAt(0).toUpperCase() || 'N',
    [currentUser],
  );

  useEffect(() => {
    if (currentUser) {
      localStorage.setItem(userStorageKey, JSON.stringify(currentUser));
      userService.upsertProfile(currentUser).catch(() => undefined);
      return;
    }

    localStorage.removeItem(userStorageKey);
  }, [currentUser]);

  const handleLogin = (event: FormEvent) => {
    event.preventDefault();
    const displayName = name.trim();
    if (!displayName) return;

    setCurrentUser({
      user_id: createUserId(),
      display_name: displayName,
      bio: 'NewsFeed reader',
    });
  };

  if (!currentUser) {
    return (
      <main className="login-shell">
        <section className="login-panel" aria-label="Join NewsFeed">
          <div className="brand-lockup">
            <div className="brand-mark">
              <Newspaper size={28} aria-hidden="true" />
            </div>
            <div>
              <h1>NewsFeed</h1>
              <p>Read articles and join live discussion rooms.</p>
            </div>
          </div>

          <form className="login-form" onSubmit={handleLogin}>
            <label htmlFor="display-name">Display name</label>
            <input
              id="display-name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="Enter your name"
              autoComplete="name"
              autoFocus
            />
            <button type="submit" disabled={!name.trim()}>
              <Sparkles size={18} aria-hidden="true" />
              Enter workspace
            </button>
          </form>
        </section>
      </main>
    );
  }

  return (
    <div className="app-shell">
      <Sidebar
        currentUser={currentUser}
        userInitial={userInitial}
        selectedCategory={selectedCategory}
        onCategoryChange={setSelectedCategory}
        onLogout={() => {
          setCurrentUser(null);
          setSelectedArticle(null);
        }}
      />
      <main className="workspace">
        <NewsPanel
          selectedCategory={selectedCategory}
          selectedArticle={selectedArticle}
          onSelectArticle={setSelectedArticle}
        />
        <ChatPanel currentUser={currentUser} selectedArticle={selectedArticle} />
      </main>
    </div>
  );
}
