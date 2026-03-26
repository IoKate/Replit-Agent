import { db } from "@workspace/db";
import { roomsTable } from "@workspace/db/schema";

const ROOMS = [
  {
    name: "Cozy Studio A",
    type: "studio",
    description:
      "A bright and modern studio apartment perfect for the independent student. Features a fully equipped kitchenette, private bathroom, and stunning views of Vienna.",
    pricePerMonth: "750",
    available: true,
    amenities: ["Private bathroom", "Kitchenette", "High-speed WiFi", "Desk & chair", "Wardrobe", "Weekly cleaning"],
    size: "22 m²",
    floor: 3,
  },
  {
    name: "Cozy Studio B",
    type: "studio",
    description:
      "An efficient studio with everything you need for comfortable student living. Located on a quiet floor with great natural light.",
    pricePerMonth: "720",
    available: true,
    amenities: ["Private bathroom", "Kitchenette", "High-speed WiFi", "Desk & chair", "Wardrobe", "Weekly cleaning"],
    size: "20 m²",
    floor: 2,
  },
  {
    name: "Single Room Classic",
    type: "single",
    description:
      "A comfortable single room with shared kitchen facilities. Ideal for students who love to socialise and meet fellow international students.",
    pricePerMonth: "550",
    available: true,
    amenities: [
      "Shared kitchen",
      "Private bathroom",
      "High-speed WiFi",
      "Desk & chair",
      "Wardrobe",
      "Communal lounge access",
      "Weekly cleaning",
    ],
    size: "18 m²",
    floor: 1,
  },
  {
    name: "Single Room Premium",
    type: "single",
    description:
      "A premium single room with upgraded furnishings and a semi-private bathroom. Perfect for students who want a bit more comfort.",
    pricePerMonth: "620",
    available: true,
    amenities: [
      "Semi-private bathroom",
      "Shared kitchen",
      "High-speed WiFi",
      "Ergonomic desk",
      "Large wardrobe",
      "Communal lounge access",
      "Weekly cleaning",
    ],
    size: "20 m²",
    floor: 4,
  },
  {
    name: "Shared Room Twin",
    type: "shared",
    description:
      "Share a spacious room with one other student. A great option for those on a budget who still want a comfortable, social environment.",
    pricePerMonth: "420",
    available: true,
    amenities: [
      "Shared kitchen",
      "Shared bathroom",
      "High-speed WiFi",
      "Individual desks",
      "Individual wardrobes",
      "Communal lounge access",
    ],
    size: "32 m² shared",
    floor: 1,
  },
  {
    name: "Deluxe Studio Suite",
    type: "deluxe",
    description:
      "Our most spacious and luxurious option. A full suite with a separate sleeping area, premium furnishings, and stunning Vienna city views. The ultimate student living experience.",
    pricePerMonth: "1050",
    available: true,
    amenities: [
      "Ensuite bathroom",
      "Full kitchenette",
      "High-speed WiFi",
      "Ergonomic desk setup",
      "Large wardrobe",
      "City views",
      "Weekly cleaning",
      "Smart TV",
      "Mini-fridge",
    ],
    size: "35 m²",
    floor: 6,
  },
  {
    name: "Deluxe Studio Garden View",
    type: "deluxe",
    description:
      "A premium deluxe studio with serene garden views. Features top-of-the-line furnishings and all modern amenities for the discerning student.",
    pricePerMonth: "980",
    available: false,
    amenities: [
      "Ensuite bathroom",
      "Full kitchenette",
      "High-speed WiFi",
      "Ergonomic desk setup",
      "Large wardrobe",
      "Garden views",
      "Weekly cleaning",
      "Smart TV",
    ],
    size: "32 m²",
    floor: 2,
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
