import { useCallback } from 'react';
import { ArrowRight } from 'lucide-react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import useOfflineData from '../hooks/useOfflineData';
import { fetchContentIndex } from '../services/contentService';
import { findVideo, getPlaylistById } from '../services/libraryService';
import { ContentLinks } from './Cards';
import {
  ErrorPage, LoadingPage, Page, PageHeader,
} from './Page';
import VideoPlayer from './VideoPlayer';

/** /video/:videoId and /playlist/:playlistId/video/:videoId, optionally ?t=seconds */
function VideoPlayerPage() {
  const { playlistId, videoId } = useParams();
  const [searchParams] = useSearchParams();

  const load = useCallback(async () => {
    const [video, playlist, contentIndex] = await Promise.all([
      findVideo(videoId), playlistId ? getPlaylistById(playlistId) : null, fetchContentIndex(),
    ]);
    return { video, playlist, contentIndex };
  }, [playlistId, videoId]);
  const { data, error, isLoading } = useOfflineData(load);

  if (isLoading) return <LoadingPage message="Loading video" />;

  const playlist = data?.playlist;
  const back = playlist
    ? { to: `/playlist/${playlistId}`, label: playlist.playlist_name }
    : { to: '/dashboard', label: 'Dashboard' };
  if (error || !data.video) {
    return <ErrorPage title="Video not found" error={error ? error.message : 'This video is not in the offline library.'} back={back} />;
  }

  const { video, contentIndex } = data;
  const items = playlist?.playlist_items || [];
  const position = items.findIndex((item) => item.external_id === video.external_id);
  const next = position === -1 ? null : items[position + 1];
  const requested = searchParams.get('t');
  const startAt = requested !== null && Number(requested) >= 0 ? Number(requested) : null;

  return (
    <Page>
      <PageHeader title={video.video_name} back={back}>
        <ContentLinks contentIndex={contentIndex} videoId={video.external_id} className="button" />
        {next && (
          <Link to={`/playlist/${playlistId}/video/${next.external_id}`} title={next.video_name} className="button">
            Next video
            <ArrowRight aria-hidden />
          </Link>
        )}
      </PageHeader>
      <VideoPlayer key={`${video.external_id}-${startAt}`} video={video} startAt={startAt} />
    </Page>
  );
}

export default VideoPlayerPage;
