import { useEffect, useMemo, useState } from 'react';
import {
  Bookmark,
  BookmarkCheck,
  Check,
  FilePlus,
  Loader2,
  MessageCircle,
  RefreshCw,
  Search,
} from 'lucide-react';
import type { Article } from '../types';
import { API_BASE, newsService } from '../services/api';

const fallbackArticles: Article[] = [
  {
    id: 'local-react-ai',
    title: 'AI is reshaping how newsrooms build reader experiences',
    content:
      'Modern news products are combining fast article discovery, contextual summaries, and article-specific discussion rooms so readers can move from scanning headlines to asking questions without leaving the story.',
    category: 'Tech',
    author_id: 'editorial',
    tags: ['AI', 'Product'],
    discussion_room_name: 'AI reader experiences Live Discussion',
    created_at: new Date(Date.now() - 1000 * 60 * 44).toISOString(),
  },
  {
    id: 'local-markets',
    title: 'Businesses prioritize practical automation over broad experiments',
    content:
      'Teams are shifting budget toward narrowly scoped automation that shortens daily workflows, connects internal data, and keeps human review in the loop for sensitive decisions.',
    category: 'Business',
    author_id: 'marketdesk',
    tags: ['Automation', 'Operations'],
    discussion_room_name: 'Business automation Live Discussion',
    created_at: new Date(Date.now() - 1000 * 60 * 115).toISOString(),
  },
  {
    id: 'local-health',
    title: 'Health platforms focus on clearer patient communication',
    content:
      'Digital health teams are simplifying appointment follow-ups, lab result explanations, and secure messaging so patients can understand next steps with less friction.',
    category: 'Health',
    author_id: 'healthwire',
    tags: ['Health', 'UX'],
    discussion_room_name: 'Patient communication Live Discussion',
    created_at: new Date(Date.now() - 1000 * 60 * 190).toISOString(),
  },
  {
    id: 'local-science',
    title: 'Climate data tools make local risk easier to compare',
    content:
      'New dashboards are pairing satellite data with local measurements, giving planners a clearer view of flooding, heat, and infrastructure stress across neighborhoods.',
    category: 'Science',
    author_id: 'sciencenow',
    tags: ['Climate', 'Data'],
    discussion_room_name: 'Climate data tools Live Discussion',
    created_at: new Date(Date.now() - 1000 * 60 * 260).toISOString(),
  },
];

type SourceState = 'loading' | 'online' | 'offline';

interface NewsPanelProps {
  selectedCategory: string;
  selectedArticle: Article | null;
  onSelectArticle: (article: Article) => void;
}

const bookmarkKey = 'newfeed.bookmarks';

const getStoredBookmarks = () => {
  const stored = localStorage.getItem(bookmarkKey);
  return stored ? (JSON.parse(stored) as string[]) : [];
};

const createDraftArticle = (category: string): Article => {
  const id = crypto.randomUUID();
  const topic = category === 'All' ? 'Tech' : category;

  return {
    id,
    author_id: 'web-editor',
    title: `Field note: ${topic} update ${new Date().toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    })}`,
    content:
      'This quick article was published from the web client and indexed for search. Edit the backend data pipeline to replace this with a full editorial composer.',
    category: topic,
    tags: [topic, 'Web'],
    discussion_room_name: `Field note ${id} Live Discussion`,
    created_at: new Date().toISOString(),
  };
};

export default function NewsPanel({
  selectedCategory,
  selectedArticle,
  onSelectArticle,
}: NewsPanelProps) {
  const [articles, setArticles] = useState<Article[]>(fallbackArticles);
  const [query, setQuery] = useState('');
  const [source, setSource] = useState<SourceState>('loading');
  const [error, setError] = useState('');
  const [bookmarks, setBookmarks] = useState<string[]>(getStoredBookmarks);
  const [publishing, setPublishing] = useState(false);

  useEffect(() => {
    localStorage.setItem(bookmarkKey, JSON.stringify(bookmarks));
  }, [bookmarks]);

  useEffect(() => {
    const controller = new AbortController();

    async function loadArticles() {
      setSource('loading');
      setError('');
      try {
        const remoteArticles = await newsService.searchArticles({
          q: query.trim() || undefined,
          category: selectedCategory === 'All' ? undefined : selectedCategory,
          limit: 30,
        });

        if (controller.signal.aborted) return;

        if (remoteArticles.length > 0) {
          setArticles(remoteArticles);
          setSource('online');
          onSelectArticle(remoteArticles[0]);
        } else {
          setArticles(fallbackArticles);
          setSource('offline');
        }
      } catch (err) {
        if (controller.signal.aborted) return;
        setArticles(fallbackArticles);
        setSource('offline');
        setError(err instanceof Error ? err.message : 'Backend is not reachable.');
      }
    }

    const timer = window.setTimeout(loadArticles, 250);
    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [query, selectedCategory, onSelectArticle]);

  const visibleArticles = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();

    return articles.filter((article) => {
      const matchesCategory =
        selectedCategory === 'All' || article.category.toLowerCase() === selectedCategory.toLowerCase();
      const matchesQuery =
        !normalizedQuery ||
        [article.title, article.content, article.category, ...article.tags]
          .join(' ')
          .toLowerCase()
          .includes(normalizedQuery);

      return matchesCategory && matchesQuery;
    });
  }, [articles, query, selectedCategory]);

  useEffect(() => {
    if (!visibleArticles.length) return;

    if (!selectedArticle || !visibleArticles.some((article) => article.id === selectedArticle.id)) {
      onSelectArticle(visibleArticles[0]);
    }
  }, [visibleArticles, selectedArticle, onSelectArticle]);

  const toggleBookmark = (articleId: string) => {
    setBookmarks((current) =>
      current.includes(articleId)
        ? current.filter((id) => id !== articleId)
        : [...current, articleId],
    );
  };

  const publishQuickArticle = async () => {
    const draft = createDraftArticle(selectedCategory);
    setPublishing(true);
    try {
      const response = await newsService.publishArticle(draft);
      const published = {
        ...draft,
        discussion_room_name: response.data.discussion_room_name || draft.discussion_room_name,
      };
      await newsService.indexArticle(published).catch(() => undefined);
      setArticles((current) => [published, ...current.filter((article) => article.id !== published.id)]);
      onSelectArticle(published);
      setSource('online');
    } catch (err) {
      setArticles((current) => [draft, ...current]);
      onSelectArticle(draft);
      setSource('offline');
      setError(err instanceof Error ? err.message : 'Published locally because backend is unavailable.');
    } finally {
      setPublishing(false);
    }
  };

  const activeArticle = selectedArticle || visibleArticles[0] || null;

  return (
    <section className="news-panel" aria-label="News reader">
      <div className="article-list">
        <header className="panel-header">
          <div>
            <p className="eyebrow">News desk</p>
            <h2>Latest articles</h2>
          </div>
          <span className={`status-pill ${source}`}>
            {source === 'loading' && <Loader2 size={14} className="spin" aria-hidden="true" />}
            {source === 'online' && <Check size={14} aria-hidden="true" />}
            {source === 'offline' && <RefreshCw size={14} aria-hidden="true" />}
            {source === 'online' ? 'API online' : source === 'offline' ? 'Offline data' : 'Loading'}
          </span>
        </header>

        <div className="toolbar">
          <label className="search-box" htmlFor="article-search">
            <Search size={18} aria-hidden="true" />
            <input
              id="article-search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search news"
            />
          </label>
          <button
            className="icon-command"
            type="button"
            onClick={publishQuickArticle}
            disabled={publishing}
            title="Publish a quick sample article"
          >
            {publishing ? <Loader2 size={18} className="spin" /> : <FilePlus size={18} />}
          </button>
        </div>

        {error && <p className="api-note">Backend: {error}</p>}

        <div className="article-scroll">
          {visibleArticles.map((article) => {
            const isSelected = activeArticle?.id === article.id;
            const isBookmarked = bookmarks.includes(article.id);

            return (
              <article
                key={article.id}
                className={`article-row ${isSelected ? 'selected' : ''}`}
                onClick={() => onSelectArticle(article)}
              >
                <div className="article-row-main">
                  <div className="row-meta">
                    <span>{article.category}</span>
                    {article.created_at && (
                      <span>{new Date(article.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                    )}
                  </div>
                  <h3>{article.title}</h3>
                  <p>{article.content}</p>
                  <div className="tag-strip">
                    {article.tags.slice(0, 3).map((tag) => (
                      <span key={tag}>{tag}</span>
                    ))}
                  </div>
                </div>
                <button
                  className="bookmark-button"
                  type="button"
                  onClick={(event) => {
                    event.stopPropagation();
                    toggleBookmark(article.id);
                  }}
                  title={isBookmarked ? 'Remove bookmark' : 'Bookmark article'}
                >
                  {isBookmarked ? <BookmarkCheck size={18} /> : <Bookmark size={18} />}
                </button>
              </article>
            );
          })}

          {!visibleArticles.length && (
            <div className="empty-state">
              <Search size={28} aria-hidden="true" />
              <p>No articles match this filter.</p>
            </div>
          )}
        </div>
      </div>

      <article className="article-detail">
        {activeArticle ? (
          <>
            <header className="detail-header">
              <div className="row-meta">
                <span>{activeArticle.category}</span>
                <span>by {activeArticle.author_id}</span>
              </div>
              <h1>{activeArticle.title}</h1>
            </header>

            <div className="detail-body">
              <p>{activeArticle.content}</p>
              <div className="detail-tags">
                {activeArticle.tags.length ? (
                  activeArticle.tags.map((tag) => <span key={tag}>{tag}</span>)
                ) : (
                  <span>General</span>
                )}
              </div>
              <div className="discussion-target">
                <MessageCircle size={18} aria-hidden="true" />
                <span>{activeArticle.discussion_room_name}</span>
              </div>
            </div>
          </>
        ) : (
          <div className="empty-state">
            <Search size={28} aria-hidden="true" />
            <p>Select an article to start reading.</p>
          </div>
        )}
      </article>

      <div className="api-footnote">Gateway: {API_BASE}</div>
    </section>
  );
}
