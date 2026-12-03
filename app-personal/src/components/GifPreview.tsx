import { useState } from 'react';

interface Props {
  url: string;
  alt: string;
  size: number;
}

/** GIF do exercício (URL do catálogo); mostra um aviso se a imagem não carregar. Mesmo padrão do painel admin. */
export function GifPreview({ url, alt, size }: Props) {
  const [failedUrl, setFailedUrl] = useState('');
  const failed = failedUrl === url;

  if (!url || failed) {
    return (
      <div className="bg-light border rounded d-flex align-items-center justify-content-center text-muted small text-center flex-shrink-0"
        style={{ width: size, height: size }}>
        {url ? 'GIF indisponível' : 'Sem GIF'}
      </div>
    );
  }
  return (
    <img src={url} alt={alt} loading="lazy" width={size} height={size}
      className="border rounded bg-white flex-shrink-0" style={{ objectFit: 'contain' }} onError={() => setFailedUrl(url)} />
  );
}
