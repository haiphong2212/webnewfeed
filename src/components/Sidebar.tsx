import { useState } from 'react';
import {
  Activity,
  BriefcaseBusiness,
  FlaskConical,
  LogOut,
  Menu,
  Newspaper,
  PanelsTopLeft,
  Stethoscope,
} from 'lucide-react';
import type { User } from '../types';

interface SidebarProps {
  currentUser: User;
  userInitial: string;
  selectedCategory: string;
  onCategoryChange: (category: string) => void;
  onLogout: () => void;
}

const categories = [
  { name: 'All', icon: PanelsTopLeft },
  { name: 'Tech', icon: Activity },
  { name: 'Business', icon: BriefcaseBusiness },
  { name: 'Science', icon: FlaskConical },
  { name: 'Health', icon: Stethoscope },
];

export default function Sidebar({
  currentUser,
  userInitial,
  selectedCategory,
  onCategoryChange,
  onLogout,
}: SidebarProps) {
  const [isOpen, setIsOpen] = useState(true);

  return (
    <aside className={`sidebar ${isOpen ? 'open' : 'collapsed'}`}>
      <div className="sidebar-top">
        <div className="sidebar-brand">
          <div className="sidebar-logo">
            <Newspaper size={22} aria-hidden="true" />
          </div>
          {isOpen && <span>NewsFeed</span>}
        </div>
        <button
          className="sidebar-toggle"
          type="button"
          onClick={() => setIsOpen((value) => !value)}
          title={isOpen ? 'Collapse sidebar' : 'Expand sidebar'}
        >
          <Menu size={20} aria-hidden="true" />
        </button>
      </div>

      <nav className="category-nav" aria-label="News categories">
        {isOpen && <p className="nav-label">Categories</p>}
        {categories.map(({ name, icon: Icon }) => (
          <button
            key={name}
            className={selectedCategory === name ? 'active' : ''}
            type="button"
            onClick={() => onCategoryChange(name)}
            title={name}
          >
            <Icon size={18} aria-hidden="true" />
            {isOpen && <span>{name}</span>}
          </button>
        ))}
      </nav>

      <div className="sidebar-user">
        <div className="avatar" aria-hidden="true">
          {userInitial}
        </div>
        {isOpen && (
          <div className="user-copy">
            <strong>{currentUser.display_name}</strong>
            <span>{currentUser.user_id}</span>
          </div>
        )}
      </div>

      <button className="logout-button" type="button" onClick={onLogout} title="Logout">
        <LogOut size={18} aria-hidden="true" />
        {isOpen && <span>Logout</span>}
      </button>
    </aside>
  );
}
