import { useState } from 'react';
import YouTube from 'react-youtube';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { toast } from 'react-toastify';
import useOfflineData from '../hooks/useOfflineData';
import { formatTimestamp } from '../offline/content';
import { extractVideoId } from '../offline/youtube';
import { addVideo, listMyPlaylists } from '../services/libraryService';
import Navbar from './Navbar';
import '../styles/AddVideo.css';

const EMPTY = { link: '', title: '', length: '', subject: '', uploadBy: '', description: '' };

const AddVideo = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [form, setForm] = useState(EMPTY);
  const [selected, setSelected] = useState(() => {
    const preset = Number(searchParams.get('playlist'));
    return preset ? [preset] : [];
  });
  const [search, setSearch] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const { data: playlists } = useOfflineData(listMyPlaylists, 'library');

  const videoId = extractVideoId(form.link);
  const change = (field) => (e) => setForm({ ...form, [field]: e.target.value });

  // Details belong to one video, so a different link starts over.
  const changeLink = (e) => {
    const link = e.target.value;
    setForm((previous) => (extractVideoId(link) === extractVideoId(previous.link)
      ? { ...previous, link }
      : { ...previous, link, title: '', length: '', uploadBy: '' }));
  };

  const readDetails = ({ target }) => {
    const { title, author } = target.getVideoData();
    const seconds = target.getDuration();
    setForm((previous) => ({
      ...previous,
      title: previous.title || title || '',
      uploadBy: previous.uploadBy || author || '',
      length: seconds ? formatTimestamp(seconds) : previous.length,
    }));
  };

  const togglePlaylist = (id) => setSelected((ids) =>
    (ids.includes(id) ? ids.filter((other) => other !== id) : [...ids, id]));

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!videoId) {
      toast.error('That is not a valid YouTube link or video ID.');
      return;
    }
    setIsSaving(true);
    try {
      const { addedTo } = await addVideo({
        external_id: videoId,
        video_name: form.title.trim(),
        subject: form.subject.trim(),
        description: form.description.trim(),
        length: form.length,
        upload_by: form.uploadBy.trim(),
      }, selected);
      toast.success(selected.length ? `Video added to ${addedTo.join(', ')}.` : 'Video added to My Videos.');
      navigate(selected.length === 1 ? `/playlist/${selected[0]}` : '/dashboard');
    } catch (error) {
      toast.error(error.message);
      setIsSaving(false);
    }
  };

  const matches = (playlists || []).filter((p) =>
    p.playlist_name.toLowerCase().includes(search.toLowerCase()));

  return (
    <div className="dashboard-container">
      <Navbar />
      <div className="dashboard-content">
        <div className="form-card">
          <h2 className="main-title">Add a New Video</h2>
          <form onSubmit={handleSubmit} className="add-video-form">
            <div className="form-container">
              <div className="form-section">
                <label htmlFor="videoId" className="form-label">YouTube link or video ID</label>
                <input type="text" id="videoId" className="form-input" value={form.link} onChange={changeLink} placeholder="https://www.youtube.com/watch?v=..." required />
                {form.link && (
                  <div className="extracted-id">
                    {videoId
                      ? <span className="valid-id">Valid Video ID: {videoId}</span>
                      : <span className="invalid-id">Invalid YouTube video ID/URL</span>}
                  </div>
                )}
                {videoId && (
                  <div className="video-preview">
                    <YouTube
                      videoId={videoId}
                      opts={{ width: '100%', height: '300', playerVars: { controls: 1 } }}
                      onReady={readDetails}
                      onStateChange={readDetails}
                      onError={() => toast.error('YouTube cannot play this video here. It may be private or not embeddable.')}
                    />
                    {form.length && <div className="video-duration">Duration: {form.length}</div>}
                  </div>
                )}

                <label htmlFor="title" className="form-label">Title</label>
                <input type="text" id="title" className="form-input" value={form.title} onChange={change('title')} placeholder="Filled in from YouTube" required />
                <div className="form-grid">
                  <div>
                    <label htmlFor="subject" className="form-label">Subject</label>
                    <input type="text" id="subject" className="form-input" value={form.subject} onChange={change('subject')} placeholder="e.g., Mathematics" required />
                  </div>
                  <div>
                    <label htmlFor="uploadby" className="form-label">Channel or lecturer</label>
                    <input type="text" id="uploadby" className="form-input" value={form.uploadBy} onChange={change('uploadBy')} placeholder="e.g., Prof. Smith" />
                  </div>
                </div>
                <label htmlFor="description" className="form-label">Description (optional)</label>
                <textarea id="description" className="form-input" value={form.description} onChange={change('description')} rows="4" />
              </div>

              <div className="form-section">
                <label htmlFor="playlist-search" className="form-label">Add to Playlists</label>
                <input type="text" id="playlist-search" className="form-input playlist-search" placeholder="Search your playlists..." value={search} onChange={(e) => setSearch(e.target.value)} />
                <div className="playlist-checkbox-container">
                  {matches.map((playlist) => (
                    <label key={playlist.playlist_id} className="playlist-checkbox-label">
                      <input type="checkbox" className="playlist-checkbox" checked={selected.includes(playlist.playlist_id)} onChange={() => togglePlaylist(playlist.playlist_id)} />
                      {playlist.playlist_name}
                    </label>
                  ))}
                  {matches.length === 0 && (
                    <div className="no-playlists-found">
                      {search ? 'No playlists match your search' : 'You have no playlists yet.'}
                    </div>
                  )}
                </div>
                <p>Leave everything unchecked to add the video to My Videos.</p>
              </div>
            </div>
            <div className="submit-container">
              <button type="submit" className="submit-btn" disabled={isSaving}>Add Video</button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};

export default AddVideo;
