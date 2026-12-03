"use client";

import { Star, Quote, Calendar, MapPin } from 'lucide-react';

interface TestimonialCardProps {
  name: string;
  text: string;
  image: string;
  rating?: number;
  service?: string;
}

/**
 * IMPORTANT: Only render this component with review data from a genuine,
 * attributable source (Google Places API, verified user submissions, etc.).
 * Do not hardcode names, quotes or images.
 */
const TestimonialCard = ({
  name,
  text,
  image,
  rating = 5,
  service = "Makeup Service"
}: TestimonialCardProps) => {
  return (
    <div
      className="
        group bg-white rounded-2xl shadow-lg p-6
        min-w-[300px] max-w-[340px]
        flex flex-col border border-pink-100
        hover:shadow-2xl hover:border-pink-300
        transition-all duration-300 relative overflow-hidden
      "
    >
      <div className="absolute -right-6 -top-6 w-24 h-24 bg-pink-100 rounded-full opacity-50 group-hover:opacity-70 transition-opacity" />

      <div className="mb-4 relative z-10">
        <Quote className="w-8 h-8 text-pink-500" fill="currentColor" />
      </div>

      <p className="text-gray-700 mb-6 line-clamp-4 flex-grow text-sm leading-relaxed relative z-10">
        &ldquo;{text}&rdquo;
      </p>

      <div className="flex items-start gap-4 relative z-10">
        <div
          className="w-16 h-16 rounded-full border-2 border-pink-300 flex-shrink-0 overflow-hidden bg-cover bg-center"
          style={{ backgroundImage: `url(${image})`, width: '64px', height: '64px' }}
          role="img"
          aria-label={`Photo of ${name}`}
        />

        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between">
            <h4 className="font-bold text-gray-800 truncate text-base">{name}</h4>
            <div className="flex items-center gap-1">
              {[...Array(5)].map((_, i) => (
                <Star
                  key={i}
                  className={`w-3 h-3 ${i < rating ? 'text-yellow-500 fill-yellow-500' : 'text-gray-300'}`}
                />
              ))}
            </div>
          </div>

          <p className="text-xs text-gray-500 mt-1">Service: {service}</p>

          <div className="flex items-center gap-3 mt-2 text-xs text-gray-400">
            <div className="flex items-center">
              <MapPin className="w-3 h-3 mr-1" />
              <span>Patna</span>
            </div>
          </div>
        </div>
      </div>

      <div className="absolute bottom-0 left-0 right-0 h-1 bg-gradient-to-r from-pink-400 to-rose-400 opacity-0 group-hover:opacity-100 transition-opacity" />
    </div>
  );
};

export default TestimonialCard;