import { useState } from 'react';
import {
  Menu, Moon, Plus, Sun, UserRound, X,
} from 'lucide-react';
import { Link, NavLink } from 'react-router-dom';
import useTheme from '../hooks/useTheme';

const LINKS = [
  ['/dashboard', 'Dashboard'],
  ['/trivia', 'Quizzes & summaries'],
  ['/groups', 'Groups'],
];

function ThemeToggle() {
  const { theme, setTheme } = useTheme();
  const other = theme === 'dark' ? 'light' : 'dark';
  const label = `Switch to ${other} mode`;
  return (
    <button type="button" className="icon-button" onClick={() => setTheme(other)} aria-label={label} title={label}>
      {theme === 'dark' ? <Sun aria-hidden /> : <Moon aria-hidden />}
    </button>
  );
}

function Navbar() {
  const [isOpen, setIsOpen] = useState(false); // only matters on small screens
  const close = () => setIsOpen(false);
  return (
    <header className="navbar">
      <nav className="navbar-inner" aria-label="Main">
        <Link to="/dashboard" className="brand" onClick={close}>Focus Flow</Link>

        <div className={`navbar-links ${isOpen ? 'open' : ''}`} id="navbar-links">
          {LINKS.map(([path, label]) => (
            <NavLink key={path} to={path} onClick={close}>{label}</NavLink>
          ))}
          <NavLink to="/add-video" className="add-video" onClick={close}>
            <Plus aria-hidden />
            Add video
          </NavLink>
        </div>

        <ThemeToggle />
        <NavLink to="/my-account" className="icon-button" onClick={close} aria-label="My account" title="My account">
          <UserRound aria-hidden />
        </NavLink>
        <button
          type="button"
          className="icon-button navbar-menu"
          onClick={() => setIsOpen(!isOpen)}
          aria-expanded={isOpen}
          aria-controls="navbar-links"
          aria-label="Menu"
        >
          {isOpen ? <X aria-hidden /> : <Menu aria-hidden />}
        </button>
      </nav>
    </header>
  );
}

export default Navbar;
