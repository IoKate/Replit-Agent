import { motion, type Variants } from "framer-motion";
import { ArrowRight, CheckCircle2, MapPin, Users, Calendar, ShieldCheck, GraduationCap } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useRooms } from "@/hooks/use-rooms";
import { RoomCard } from "@/components/RoomCard";
import { Skeleton } from "@/components/ui/skeleton";

const fadeInUp: Variants = {
  hidden: { opacity: 0, y: 40 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.6, ease: "easeOut" } }
};

const staggerContainer: Variants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { staggerChildren: 0.1 }
  }
};

export default function Home() {
  const { data: rooms, isLoading, isError } = useRooms();

  return (
    <main className="min-h-screen bg-background pb-24 overflow-hidden">
      
      {/* Navbar (Simple) */}
      <nav className="fixed top-0 left-0 right-0 z-40 glass-panel border-b-0 border-white/10 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-primary flex items-center justify-center p-1.5">
              <img 
                src={`${import.meta.env.BASE_URL}images/logo-mark.png`} 
                alt="Social Hub Logo" 
                className="w-full h-full object-contain invert brightness-0"
                onError={(e) => {
                   (e.target as HTMLImageElement).style.display = 'none';
                }}
              />
            </div>
            <span className="font-display font-bold text-xl tracking-tight hidden sm:block">Social Hub <span className="text-muted-foreground font-normal">Vienna</span></span>
          </div>
          <div className="flex items-center gap-4">
            <a href="https://api.whatsapp.com/send?phone=YOUR_NUMBER" target="_blank" rel="noreferrer" className="hidden md:flex items-center gap-2 text-sm font-semibold hover:text-primary transition-colors">
              Chat on WhatsApp
            </a>
            <Button onClick={() => window.open("https://www.socialhubhotels.com/vienna/", "_blank")}>
              Book Now
            </Button>
          </div>
        </div>
      </nav>

      {/* Hero Section */}
      <section className="relative pt-32 pb-20 lg:pt-48 lg:pb-32 px-4 sm:px-6 lg:px-8">
        {/* Background elements */}
        <div className="absolute inset-0 -z-10 overflow-hidden">
          <img 
            src={`${import.meta.env.BASE_URL}images/abstract-pattern.png`} 
            alt="Background Pattern" 
            className="w-full h-full object-cover opacity-[0.03]"
          />
          <div className="absolute top-0 right-0 w-[50vw] h-[50vw] bg-primary/20 rounded-full blur-[120px] -translate-y-1/2 translate-x-1/3"></div>
          <div className="absolute bottom-0 left-0 w-[40vw] h-[40vw] bg-accent/30 rounded-full blur-[100px] translate-y-1/3 -translate-x-1/4"></div>
        </div>

        <div className="max-w-7xl mx-auto">
          <div className="grid lg:grid-cols-2 gap-12 lg:gap-8 items-center">
            <motion.div 
              initial="hidden"
              animate="visible"
              variants={staggerContainer}
              className="max-w-2xl"
            >
              <motion.div variants={fadeInUp} className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-secondary text-secondary-foreground text-sm font-semibold mb-6 border border-border">
                <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse"></span>
                Rooms available for Winter Semester
              </motion.div>
              
              <motion.h1 variants={fadeInUp} className="text-5xl sm:text-6xl lg:text-7xl font-display font-extrabold leading-[1.1] mb-6 text-balance">
                More than just a <span className="text-primary relative whitespace-nowrap">
                  student room.
                  <svg className="absolute -bottom-2 left-0 w-full h-3 text-primary/30" viewBox="0 0 100 10" preserveAspectRatio="none">
                    <path d="M0 5 Q 50 10 100 5" stroke="currentColor" strokeWidth="4" fill="transparent" />
                  </svg>
                </span>
              </motion.h1>
              
              <motion.p variants={fadeInUp} className="text-lg sm:text-xl text-muted-foreground mb-8 max-w-lg leading-relaxed">
                Welcome to Social Hub Vienna. Fully furnished rooms, incredible spaces to learn and play, and a community of students from around the world.
              </motion.p>
              
              <motion.div variants={fadeInUp} className="flex flex-col sm:flex-row gap-4">
                <Button size="lg" className="text-base h-14" onClick={() => {
                  document.getElementById('rooms')?.scrollIntoView({ behavior: 'smooth' });
                }}>
                  View Rooms <ArrowRight className="w-5 h-5 ml-2" />
                </Button>
                <Button size="lg" variant="outline" className="text-base h-14" onClick={() => window.open("https://www.socialhubhotels.com/vienna/", "_blank")}>
                  Explore the Community
                </Button>
              </motion.div>

              <motion.div variants={fadeInUp} className="mt-12 flex items-center gap-6 text-sm font-medium text-foreground/80">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-5 h-5 text-primary" /> All bills included
                </div>
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-5 h-5 text-primary" /> Fully furnished
                </div>
              </motion.div>
            </motion.div>

            {/* Hero Images Grid */}
            <motion.div 
              initial={{ opacity: 0, x: 40 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.8, delay: 0.2, ease: "easeOut" }}
              className="relative"
            >
              <div className="grid grid-cols-2 gap-4">
                {/* landing page hero scenic modern student bedroom */}
                <img 
                  src="https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?w=800&q=80" 
                  alt="Student Room" 
                  className="rounded-3xl object-cover h-64 w-full shadow-lg"
                />
                <div className="grid grid-rows-2 gap-4">
                  {/* landing page hero modern coliving space */}
                  <img 
                    src="https://pixabay.com/get/gc41adbf107c10d218925b427817f36b1c6a8947b4fdb6c244b9c4e62bf6ef46577a8bd6a3b1a81919e4e59befc0098cf_1280.jpg" 
                    alt="Study Area" 
                    className="rounded-3xl object-cover h-[120px] w-full shadow-md"
                  />
                  <div className="bg-primary rounded-3xl p-6 flex flex-col justify-center text-primary-foreground shadow-md">
                    <div className="text-4xl font-display font-black mb-1">500+</div>
                    <div className="text-sm font-medium opacity-90">Students joining this year</div>
                  </div>
                </div>
              </div>
              
              {/* Floating Badge */}
              <div className="absolute -left-8 top-1/2 glass-panel p-4 rounded-2xl animate-bounce" style={{ animationDuration: '3s' }}>
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-green-100 rounded-full flex items-center justify-center">
                    <MapPin className="w-5 h-5 text-green-600" />
                  </div>
                  <div>
                    <div className="text-xs font-bold text-muted-foreground uppercase tracking-wide">Location</div>
                    <div className="text-sm font-bold">2nd District, Vienna</div>
                  </div>
                </div>
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* Value Props */}
      <section className="py-20 bg-foreground text-background">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <h2 className="text-3xl md:text-5xl font-display font-bold mb-4 text-white">Everything you need under one roof.</h2>
            <p className="text-lg text-white/60 max-w-2xl mx-auto">Focus on your studies and making memories. We take care of the rest.</p>
          </div>

          <div className="grid md:grid-cols-4 gap-8">
            {[
              { icon: Users, title: "Global Community", desc: "Connect with students from over 50 different countries." },
              { icon: ShieldCheck, title: "24/7 Security", desc: "Round-the-clock staff and secure keycard access." },
              { icon: Calendar, title: "Daily Events", desc: "Workshops, parties, and networking events every week." },
              { icon: GraduationCap, title: "Study Spaces", desc: "Quiet zones and collaborative workspaces for all your needs." },
            ].map((feature, i) => (
              <div key={i} className="flex flex-col items-center text-center p-6 rounded-2xl bg-white/5 border border-white/10 hover:bg-white/10 transition-colors">
                <div className="w-14 h-14 rounded-full bg-primary/20 flex items-center justify-center mb-6">
                  <feature.icon className="w-7 h-7 text-primary" />
                </div>
                <h3 className="text-xl font-bold text-white mb-2">{feature.title}</h3>
                <p className="text-sm text-white/60">{feature.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Rooms Section */}
      <section id="rooms" className="py-24 px-4 sm:px-6 lg:px-8 relative">
        <div className="max-w-7xl mx-auto">
          <div className="flex flex-col md:flex-row md:items-end justify-between mb-12 gap-6">
            <div>
              <h2 className="text-4xl md:text-5xl font-display font-bold mb-4">Find your perfect space.</h2>
              <p className="text-lg text-muted-foreground max-w-2xl">From cozy singles to spacious studios with private kitchens. All fully furnished and ready for you.</p>
            </div>
            <div className="flex items-center gap-2 text-sm font-semibold bg-secondary px-4 py-2 rounded-lg">
              <span>Prices include fast Wi-Fi, utilities, and gym access.</span>
            </div>
          </div>

          {isLoading ? (
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8">
              {[1, 2, 3].map((i) => (
                <div key={i} className="flex flex-col space-y-4">
                  <Skeleton className="h-64 rounded-3xl" />
                  <Skeleton className="h-8 w-2/3" />
                  <Skeleton className="h-4 w-full" />
                  <Skeleton className="h-4 w-4/5" />
                  <div className="flex gap-2 pt-4">
                    <Skeleton className="h-8 w-20" />
                    <Skeleton className="h-8 w-20" />
                  </div>
                  <Skeleton className="h-12 w-full mt-4" />
                </div>
              ))}
            </div>
          ) : isError ? (
            <div className="bg-destructive/10 border border-destructive/20 text-destructive p-8 rounded-3xl text-center">
              <h3 className="text-xl font-bold mb-2">Oops! Couldn't load rooms.</h3>
              <p>Our sales agent can still help you via the chat below.</p>
            </div>
          ) : rooms && rooms.length > 0 ? (
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8">
              {rooms.map((room) => (
                <RoomCard key={room.id} room={room} />
              ))}
            </div>
          ) : (
            <div className="text-center py-20 bg-muted/50 rounded-3xl border border-border border-dashed">
              <h3 className="text-2xl font-bold mb-2 text-foreground">No rooms listed right now.</h3>
              <p className="text-muted-foreground">Check back later or ask our agent in the chat.</p>
            </div>
          )}
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-20 px-4 sm:px-6 lg:px-8">
        <div className="max-w-5xl mx-auto bg-primary rounded-[3rem] p-10 md:p-16 text-center shadow-2xl relative overflow-hidden">
          {/* Decorative shapes */}
          <div className="absolute top-0 right-0 w-64 h-64 bg-white/20 rounded-full blur-3xl -translate-y-1/2 translate-x-1/2"></div>
          <div className="absolute bottom-0 left-0 w-64 h-64 bg-black/10 rounded-full blur-3xl translate-y-1/2 -translate-x-1/2"></div>
          
          <div className="relative z-10">
            <h2 className="text-4xl md:text-6xl font-display font-black text-primary-foreground mb-6">Ready to move in?</h2>
            <p className="text-xl text-primary-foreground/80 mb-10 max-w-2xl mx-auto font-medium">
              Spaces fill up fast. Use our chat assistant to find out more, or head straight to our booking portal to secure your room.
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
              <Button 
                size="lg" 
                variant="default"
                className="bg-foreground text-background hover:bg-foreground/90 h-14 px-8 text-lg shadow-xl hover:shadow-2xl hover:-translate-y-1"
                onClick={() => window.open("https://www.socialhubhotels.com/vienna/", "_blank")}
              >
                Book Your Room Now <ArrowRight className="w-5 h-5 ml-2" />
              </Button>
            </div>
          </div>
        </div>
      </section>

    </main>
  );
}
