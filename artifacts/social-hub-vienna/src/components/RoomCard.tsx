import { MapPin, Maximize, Wifi, Tv, Coffee } from "lucide-react";
import { Button } from "./ui/button";
import type { Room } from "@workspace/api-client-react/src/generated/api.schemas";

export function RoomCard({ room }: { room: Room }) {
  // Map some basic amenities to icons for visual flair
  const renderAmenityIcon = (amenity: string) => {
    const a = amenity.toLowerCase();
    if (a.includes('wifi') || a.includes('internet')) return <Wifi className="w-4 h-4" />;
    if (a.includes('tv')) return <Tv className="w-4 h-4" />;
    if (a.includes('kitchen') || a.includes('coffee')) return <Coffee className="w-4 h-4" />;
    return <span className="w-1.5 h-1.5 rounded-full bg-primary/50 block mr-1" />;
  };

  const isAvailable = room.available ?? true;

  return (
    <div className="group flex flex-col bg-card rounded-3xl overflow-hidden border border-border shadow-sm hover:shadow-xl transition-all duration-500 hover:-translate-y-1">
      <div className="relative h-64 overflow-hidden bg-muted">
        {room.imageUrl ? (
          <img 
            src={room.imageUrl} 
            alt={room.name} 
            className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
            loading="lazy"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-muted-foreground bg-secondary">
            No image available
          </div>
        )}
        
        {/* Type Badge */}
        <div className="absolute top-4 left-4">
          <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider bg-white/90 backdrop-blur-md text-foreground shadow-sm">
            {room.type}
          </span>
        </div>

        {/* Availability Badge */}
        {!isAvailable && (
          <div className="absolute inset-0 bg-background/60 backdrop-blur-sm flex items-center justify-center z-10">
            <span className="inline-flex items-center px-4 py-2 rounded-full text-sm font-bold bg-secondary text-secondary-foreground shadow-lg">
              Currently Unavailable
            </span>
          </div>
        )}
      </div>

      <div className="p-6 flex flex-col flex-1">
        <div className="flex justify-between items-start mb-2">
          <h3 className="text-xl font-bold font-display">{room.name}</h3>
          <div className="text-right">
            <span className="block text-2xl font-bold text-primary">€{room.pricePerMonth}</span>
            <span className="text-xs text-muted-foreground font-medium uppercase tracking-wide">/ month</span>
          </div>
        </div>

        <p className="text-muted-foreground text-sm mb-6 line-clamp-2 flex-1">
          {room.description}
        </p>

        <div className="flex items-center gap-4 text-sm text-foreground/80 mb-6 py-4 border-y border-border/50">
          {room.size && (
            <div className="flex items-center gap-1.5 font-medium">
              <Maximize className="w-4 h-4 text-primary" />
              {room.size}
            </div>
          )}
          {room.floor !== undefined && (
            <div className="flex items-center gap-1.5 font-medium">
              <MapPin className="w-4 h-4 text-primary" />
              Floor {room.floor}
            </div>
          )}
        </div>

        <div className="mb-6">
          <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground mb-3">Included Amenities</h4>
          <div className="flex flex-wrap gap-2">
            {room.amenities?.slice(0, 4).map((amenity, i) => (
              <span key={i} className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-secondary text-secondary-foreground text-xs font-medium">
                {renderAmenityIcon(amenity)}
                {amenity}
              </span>
            ))}
            {(room.amenities?.length || 0) > 4 && (
              <span className="inline-flex items-center px-2.5 py-1 rounded-md bg-secondary/50 text-muted-foreground text-xs font-medium">
                +{room.amenities!.length - 4} more
              </span>
            )}
          </div>
        </div>

        <Button 
          className="w-full mt-auto" 
          size="lg"
          disabled={!isAvailable}
          onClick={() => window.open("https://www.socialhubhotels.com/vienna/", "_blank")}
        >
          {isAvailable ? "Book This Room" : "Join Waitlist"}
        </Button>
      </div>
    </div>
  );
}
