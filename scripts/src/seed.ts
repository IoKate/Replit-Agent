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
      "Spacious room with a queen-size bed and private bathroom. Access to a shared kitchen — great if you enjoy the social vibe of communal living. Single occupancy.",
    pricePerMonth: "916",
    available: true,
    amenities: ["Private bathroom", "Shared kitchen access", "Queen-size bed", ...SHARED_AMENITIES],
    size: "17 m²",
    floor: null,
    imageUrl:
      "https://www.thesocialhub.co/4a0992/globalassets/03.-property-pages/vienna/00-images/02a-stay-student/03-room-listing/the-student-hotel-vienna-executive-queen.jpg",
  },
  {
    name: "Deluxe Double",
    type: "deluxe",
    description:
      "Generous room with a queen-size bed, city views, and your own private bathroom. Access to a shared kitchen. A real step up in comfort and space. Single occupancy.",
    pricePerMonth: "1150",
    available: true,
    amenities: ["Private bathroom", "Shared kitchen access", "Queen-size bed", "City views", ...SHARED_AMENITIES],
    size: "31 m²",
    floor: null,
    imageUrl:
      "https://www.thesocialhub.co/4a5fd5/globalassets/03.-property-pages/vienna/00-images/02a-stay-student/03-room-listing/room-listing_vienna_740x410px_deluxe-studio.jpg",
  },
  {
    name: "Executive Studio",
    type: "studio",
    description:
      "A self-contained studio with a king-size bed and private kitchenette — complete independence with all the social benefits of The Social Hub. Single occupancy.",
    pricePerMonth: "1350",
    available: true,
    amenities: ["Private bathroom", "Private kitchenette", "King-size bed", ...SHARED_AMENITIES],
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
