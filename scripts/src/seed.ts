import { db } from "@workspace/db";
import { roomsTable } from "@workspace/db/schema";

const SHARED_AMENITIES = [
  "Single occupancy",
  "High-speed Wi-Fi",
  "Desk & chair",
  "Climate control",
  "Bed linen & towels",
  "Monthly room cleaning",
  "Gym access (24/7)",
  "Free bike-sharing",
  "Free laundry facilities",
  "Restaurant on site",
  "Community spaces (24/7)",
  "Community events & workshops",
  "24/7 reception",
  "Wi-Fi, utilities & maintenance included",
];

const ROOMS = [
  {
    name: "Executive Double",
    type: "single",
    description:
      "Feel completely at home in this comfortable room. It features a cozy double bed (160 × 200 cm), a private bathroom, a flat-screen TV, air conditioning, and ultra-fast Wi-Fi. Access to a shared kitchen. Single occupancy.",
    pricePerMonth: "916",
    available: true,
    amenities: [
      "Queen-size bed (160 × 200 cm)",
      "Private bathroom",
      "Shared kitchen",
      "Desk",
      "Flat-screen TV",
      "Air conditioning",
      "Ultra-fast Wi-Fi",
      "Free bike-sharing",
      ...SHARED_AMENITIES,
    ],
    size: "17 m²",
    floor: null,
    imageUrl:
      "https://www.thesocialhub.co/4a0992/globalassets/03.-property-pages/vienna/00-images/02a-stay-student/03-room-listing/the-student-hotel-vienna-executive-queen.jpg",
  },
  {
    name: "Deluxe Double",
    type: "deluxe",
    description:
      "Prefer a bit more space? This larger room offers a spacious layout with a comfortable double bed (160 × 200 cm), a luxurious private bathroom, air conditioning, a flat-screen TV, and ultra-fast Wi-Fi. Access to a shared kitchen and city views. Single occupancy.",
    pricePerMonth: "1150",
    available: true,
    amenities: [
      "Queen-size bed (160 × 200 cm)",
      "Private bathroom",
      "Shared kitchen",
      "City views",
      "Desk",
      "Flat-screen TV",
      "Air conditioning",
      "Ultra-fast Wi-Fi",
      "Free bike-sharing",
      ...SHARED_AMENITIES,
    ],
    size: "24 m²",
    floor: null,
    imageUrl:
      "https://www.thesocialhub.co/4a5fd5/globalassets/03.-property-pages/vienna/00-images/02a-stay-student/03-room-listing/room-listing_vienna_740x410px_deluxe-studio.jpg",
  },
  {
    name: "Executive Studio",
    type: "studio",
    description:
      "Spacious and luxurious, this studio offers the perfect stay with a private kitchenette, a private bathroom, and a king-size bed (180 × 200 cm). Complete independence with all the social benefits of The Social Hub. Single occupancy.",
    pricePerMonth: "1350",
    available: true,
    amenities: [
      "King-size bed (180 × 200 cm)",
      "Private bathroom",
      "Private kitchenette",
      "Desk",
      "Flat-screen TV",
      "Air conditioning",
      "Ultra-fast Wi-Fi",
      "Free bike-sharing",
      ...SHARED_AMENITIES,
    ],
    size: "28 m²",
    floor: null,
    imageUrl:
      "https://www.thesocialhub.co/4a5fd5/globalassets/03.-property-pages/vienna/00-images/02a-stay-student/03-room-listing/room-listing_vienna_740x410px_executive-studio.jpg",
  },
];

async function seed() {
  console.log("Seeding rooms...");
  await db.delete(roomsTable);
  await db.insert(roomsTable).values(ROOMS);
  console.log(`Inserted ${ROOMS.length} rooms.`);
  process.exit(0);
}

seed().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
