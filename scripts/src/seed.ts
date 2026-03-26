import { db } from "@workspace/db";
import { roomsTable } from "@workspace/db/schema";

const SHARED_AMENITIES = [
  "High-speed Wi-Fi",
  "Desk & chair",
  "Climate control",
  "Bed linen & towels",
  "Monthly room cleaning",
  "Gym access (24/7)",
  "Bike-sharing",
  "Laundry facilities (monthly credits)",
  "Community spaces (24/7)",
  "Events & workshops",
  "24/7 security & reception",
  "Workspace & coworking access",
  "Wi-Fi, utilities & maintenance included",
];

const ROOMS = [
  {
    name: "Executive Double",
    type: "single",
    description:
      "Feel right at home in these spacious rooms with comfy double beds. Includes a private bathroom and access to a shared kitchen. All-inclusive: Wi-Fi, utilities, gym, bike-sharing, laundry, monthly cleaning, and community spaces — everything in one monthly payment.",
    pricePerMonth: "916",
    available: true,
    amenities: ["Private bathroom", "Shared kitchen", ...SHARED_AMENITIES],
    size: "17 m²",
    floor: null,
    imageUrl:
      "https://www.thesocialhub.co/4a0992/globalassets/03.-property-pages/vienna/00-images/02a-stay-student/03-room-listing/the-student-hotel-vienna-executive-queen.jpg",
  },
  {
    name: "Executive Studio",
    type: "studio",
    description:
      "A luxurious and spacious hub to call home, featuring a king-size bed and a private kitchenette. All-inclusive: Wi-Fi, utilities, gym, bike-sharing, laundry, monthly cleaning, and community spaces — everything in one monthly payment.",
    pricePerMonth: "1150",
    available: true,
    amenities: ["Private bathroom", "Private kitchenette", "King-size bed", ...SHARED_AMENITIES],
    size: "28 m²",
    floor: null,
    imageUrl:
      "https://www.thesocialhub.co/4a5fd5/globalassets/03.-property-pages/vienna/00-images/02a-stay-student/03-room-listing/room-listing_vienna_740x410px_executive-studio.jpg",
  },
  {
    name: "Deluxe Studio",
    type: "deluxe",
    description:
      "Oversized room with a king-size bed and stunning city views — the complete package. Comes with a private kitchenette and bathroom. All-inclusive: Wi-Fi, utilities, gym, bike-sharing, laundry, monthly cleaning, and community spaces — everything in one monthly payment.",
    pricePerMonth: "1350",
    available: true,
    amenities: ["Private bathroom", "Private kitchenette", "King-size bed", "City views", ...SHARED_AMENITIES],
    size: "31 m²",
    floor: null,
    imageUrl:
      "https://www.thesocialhub.co/4a5fd5/globalassets/03.-property-pages/vienna/00-images/02a-stay-student/03-room-listing/room-listing_vienna_740x410px_deluxe-studio.jpg",
  },
];

async function seed() {
  console.log("Seeding rooms from thesocialhub.co/vienna/student-stay...");
  await db.delete(roomsTable);
  await db.insert(roomsTable).values(ROOMS);
  console.log(`Inserted ${ROOMS.length} rooms.`);
  process.exit(0);
}

seed().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
