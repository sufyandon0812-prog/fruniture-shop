import { useState } from 'react';
import { Sofa } from 'lucide-react';
import { FurnitureCategory } from '../types';
import { CATEGORY_IMAGES } from '../utils/storage';

interface CategoryImageProps {
  category: FurnitureCategory;
  alt: string;
  className?: string;
}

export function CategoryImage({ category, alt, className = 'w-full h-full object-cover' }: CategoryImageProps) {
  const [failed, setFailed] = useState(false);
  const src = CATEGORY_IMAGES[category];

  if (failed || !src) {
    return (
      <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-[#ECEEF1] to-[#DFE3E8] text-[#5B6472] p-3 text-center">
        <Sofa className="w-6 h-6 mb-1 opacity-70" />
        <span className="text-xs font-medium">{category}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
      loading="lazy"
    />
  );
}
