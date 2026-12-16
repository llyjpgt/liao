import { Users } from 'lucide-react';

interface AvatarProps {
  src?: string | null;
  name?: string | null;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  online?: boolean;
  isGroup?: boolean;
}

const SIZE_MAP = {
  sm: 'h-9 w-9 text-[12px]',
  md: 'h-11 w-11 text-[14px]',
  lg: 'h-12 w-12 text-[15px]',
  xl: 'h-20 w-20 text-[24px]',
};

const DOT_MAP = {
  sm: 'h-2.5 w-2.5',
  md: 'h-3 w-3',
  lg: 'h-3 w-3',
  xl: 'h-4 w-4',
};

export function Avatar({ src, name, size = 'md', online, isGroup }: AvatarProps) {
  const initial = (name?.trim()?.[0] || '?').toUpperCase();

  return (
    <div className="relative shrink-0">
      <div
        className={`${SIZE_MAP[size]} flex items-center justify-center overflow-hidden rounded-full border border-[#212327] bg-[#1a1c20] text-[#dadbdf]`}
      >
        {src ? (
          <img src={src} alt={name || ''} className="h-full w-full object-cover" />
        ) : isGroup ? (
          <Users className="h-[46%] w-[46%] text-[#a0c3ec]" strokeWidth={1.5} />
        ) : (
          <span className="font-mono-meta">{initial}</span>
        )}
      </div>

      {online !== undefined && (
        <span
          title={online ? '在线' : '离线'}
          className={`${DOT_MAP[size]} absolute bottom-0 right-0 rounded-full border-2 border-[#0a0a0a] ${
            online ? 'bg-[#ff7a17]' : 'bg-[#363a3f]'
          }`}
        />
      )}
    </div>
  );
}
