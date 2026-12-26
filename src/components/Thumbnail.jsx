import { useState } from 'react';

/** A YouTube thumbnail that still shows something useful without a connection. */
function Thumbnail({ videoId, title, quality = 'hqdefault', ...props }) {
  const [failedId, setFailedId] = useState(null);
  if (failedId === videoId) {
    return <div className="thumbnail-missing" {...props}>{title}</div>;
  }
  return (
    <img
      src={`https://img.youtube.com/vi/${videoId}/${quality}.jpg`}
      alt={title}
      loading="lazy"
      onError={() => setFailedId(videoId)}
      {...props}
    />
  );
}

export default Thumbnail;
