import { useState } from 'react';
import Thumbnail from './Thumbnail';

const ROTATIONS = [-25, -12, 0];
const SPREAD = [-120, -50, 0];

const StackedThumbnails = ({ videos }) => {
  const [hovered, setHovered] = useState(false);
  const thumbnails = videos.slice(0, 3);

  if (!thumbnails.length) {
    return (
      <div className="stacked-thumbnails empty-thumbnails">
        <div className="no-thumbnails">No videos yet</div>
      </div>
    );
  }

  return (
    <div
      className="stacked-thumbnails"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{
        position: 'relative', height: 160, width: '100%', display: 'flex', justifyContent: 'center', alignItems: 'center',
      }}
    >
      {thumbnails.map((video, index) => (
        <div
          key={video.playlist_item_id}
          data-index={index}
          className="stacked-thumbnail"
          style={{
            position: 'absolute',
            top: 0,
            left: '50%',
            zIndex: index,
            width: 160,
            height: 120,
            transform: hovered
              ? `translateX(calc(-50% + ${SPREAD[index]}px)) rotateZ(${ROTATIONS[index]}deg)`
              : `translateX(calc(-50% + ${index * 5}px)) translateZ(${-(3 - index) * 10}px) rotateZ(${index * 2}deg) scale(${1 - index * 0.1})`,
            transition: 'transform 0.5s ease',
            transformOrigin: 'center bottom',
          }}
        >
          <Thumbnail
            videoId={video.external_id}
            title={video.video_name}
            quality="mqdefault"
            style={{
              width: '100%', height: '100%', objectFit: 'cover', borderRadius: 4, boxShadow: '0 2px 4px rgba(0,0,0,0.1)',
            }}
          />
        </div>
      ))}
    </div>
  );
};

export default StackedThumbnails;
