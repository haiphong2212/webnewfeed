import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Loader2, LogIn, Newspaper, UserPlus } from 'lucide-react';
import Sidebar from './components/Sidebar';
import NewsPanel from './components/NewsPanel';
import ChatPanel from './components/ChatPanel';
import type { Article, User } from './types';
import { authService, getStoredSession, setStoredSession, userService } from './services/api';
import './App.css';

type AuthMode = 'login' | 'register';

const emptyAuthForm = {
  email: '',
  password: '',
  firstName: '',
  lastName: '',
};

export default function App() {
  const [currentUser, setCurrentUser] = useState<User | null>(() => getStoredSession()?.user || null);
  const [authMode, setAuthMode] = useState<AuthMode>('login');
  const [authForm, setAuthForm] = useState(emptyAuthForm);
  const [authError, setAuthError] = useState('');
  const [authLoading, setAuthLoading] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [selectedArticle, setSelectedArticle] = useState<Article | null>(null);

  const userInitial = useMemo(
    () => currentUser?.display_name.trim().charAt(0).toUpperCase() || 'N',
    [currentUser],
  );

  useEffect(() => {
    if (!currentUser) return;

    userService
      .upsertProfile({
        user_id: currentUser.user_id,
        display_name: currentUser.display_name,
        bio: currentUser.bio || '',
      })
      .catch(() => undefined);
  }, [currentUser]);

  const updateAuthField = (field: keyof typeof authForm, value: string) => {
    setAuthError('');
    setAuthForm((current) => ({ ...current, [field]: value }));
  };

  const handleAuth = async (event: FormEvent) => {
    event.preventDefault();
    setAuthError('');
    setAuthLoading(true);

    try {
      const email = authForm.email.trim().toLowerCase();
      const password = authForm.password;

      const session =
        authMode === 'register'
          ? await authService.registerAndLogin({
              email,
              password,
              first_name: authForm.firstName.trim(),
              last_name: authForm.lastName.trim(),
            })
          : await authService.login(email, password);

      setCurrentUser(session.user);
      setAuthForm(emptyAuthForm);
    } catch (error) {
      setAuthError(error instanceof Error ? error.message : 'Authentication failed.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLogout = async () => {
    await authService.logout();
    setStoredSession(null);
    setCurrentUser(null);
    setSelectedArticle(null);
  };

  if (!currentUser) {
    const canSubmit = Boolean(
      authForm.email.trim() &&
      authForm.password.length >= 8 &&
      (authMode === 'login' || (authForm.firstName.trim() && authForm.lastName.trim())),
    );

    return (
      <main className="login-shell">
        <section className="login-panel" aria-label="NewsFeed authentication">
          <div className="brand-lockup">
            <div className="brand-mark">
              <Newspaper size={28} aria-hidden="true" />
            </div>
            <div>
              <h1>NewsFeed</h1>
              <p>Use your backend account to read, publish, and join rooms.</p>
            </div>
          </div>

          <div className="auth-tabs" role="tablist" aria-label="Authentication mode">
            <button
              type="button"
              className={authMode === 'login' ? 'active' : ''}
              onClick={() => {
                setAuthMode('login');
                setAuthError('');
              }}
            >
              <LogIn size={17} aria-hidden="true" />
              Login
            </button>
            <button
              type="button"
              className={authMode === 'register' ? 'active' : ''}
              onClick={() => {
                setAuthMode('register');
                setAuthError('');
              }}
            >
              <UserPlus size={17} aria-hidden="true" />
              Register
            </button>
          </div>

          <form className="login-form" onSubmit={handleAuth}>
            {authMode === 'register' && (
              <div className="form-grid two">
                <label>
                  First name
                  <input
                    value={authForm.firstName}
                    onChange={(event) => updateAuthField('firstName', event.target.value)}
                    autoComplete="given-name"
                  />
                </label>
                <label>
                  Last name
                  <input
                    value={authForm.lastName}
                    onChange={(event) => updateAuthField('lastName', event.target.value)}
                    autoComplete="family-name"
                  />
                </label>
              </div>
            )}

            <label>
              Email
              <input
                type="email"
                value={authForm.email}
                onChange={(event) => updateAuthField('email', event.target.value)}
                autoComplete="email"
                autoFocus
              />
            </label>

            <label>
              Password
              <input
                type="password"
                value={authForm.password}
                onChange={(event) => updateAuthField('password', event.target.value)}
                autoComplete={authMode === 'login' ? 'current-password' : 'new-password'}
                minLength={8}
              />
            </label>

            {authError && <p className="form-error">{authError}</p>}

            <button type="submit" disabled={!canSubmit || authLoading}>
              {authLoading ? <Loader2 size={18} className="spin" /> : authMode === 'login' ? <LogIn size={18} /> : <UserPlus size={18} />}
              {authMode === 'login' ? 'Login' : 'Create account'}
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
        onLogout={handleLogout}
      />
      <main className="workspace">
        <NewsPanel
          currentUser={currentUser}
          selectedCategory={selectedCategory}
          selectedArticle={selectedArticle}
          onSelectArticle={setSelectedArticle}
        />
        <ChatPanel currentUser={currentUser} selectedArticle={selectedArticle} />
      </main>
    </div>
  );
}
