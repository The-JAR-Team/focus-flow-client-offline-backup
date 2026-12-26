import { Link, useNavigate } from 'react-router-dom';
import '../styles/Navbar.css';

const LINKS = [
  ['/dashboard', 'Dashboard'],
  ['/groups', 'Groups'],
  ['/add-video', 'Add Video'],
  ['/create-playlist', 'Create Playlist'],
  ['/trivia', 'Trivia/Summaries'],
];

function Navbar() {
  const navigate = useNavigate();
  return (
    <nav className="navbar">
      <div className="navbar-left">
        <Link to="/dashboard" className="navbar-brand">Focus Flow</Link>
        {LINKS.map(([path, label]) => (
          <button key={path} type="button" className="nav-button" onClick={() => navigate(path)}>
            {label}
          </button>
        ))}
      </div>
      <div className="navbar-right">
        <button type="button" className="nav-button account-button" onClick={() => navigate('/my-account')}>
          My Account
        </button>
      </div>
    </nav>
  );
}

export default Navbar;
