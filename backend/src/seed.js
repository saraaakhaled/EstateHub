// Usage: npm run seed          (adds demo data if DB is empty)
//        npm run seed:reset    (drops demo collections first)
require("dotenv").config({ quiet: true });
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const User = require("./models/User");
const Property = require("./models/Property");
const Amenity = require("./models/Amenity");
const Inquiry = require("./models/Inquiry");
const Favorite = require("./models/Favorite");
const ViewingAppointment = require("./models/ViewingAppointment");
const Message = require("./models/Message");
const Notification = require("./models/Notification");
const RefreshToken = require("./models/RefreshToken");

const PASSWORD = process.env.SEED_PASSWORD || "Password123";
const day = 86400000;

const AMENITIES = [["Parking", "🅿️"], ["Swimming Pool", "🏊"], ["Gym", "🏋️"], ["Garden", "🌳"], ["Security", "🔒"], ["Elevator", "🛗"], ["Balcony", "🌇"], ["Central A/C", "❄️"], ["Sea View", "🌊"], ["Furnished", "🛋️"]];

const CITIES = [
  { name: "New Cairo", lat: 30.0074, lng: 31.4913 },
  { name: "Zamalek", lat: 30.0626, lng: 31.2197 },
  { name: "Sheikh Zayed", lat: 30.0444, lng: 30.9767 },
  { name: "Maadi", lat: 29.9602, lng: 31.2569 },
  { name: "Alexandria", lat: 31.2001, lng: 29.9187 },
  { name: "North Coast", lat: 30.9626, lng: 28.8553 },
  { name: "Hurghada", lat: 27.2579, lng: 33.8116 },
];
const TYPES = ["Apartment", "Villa", "House", "Office", "Land", "Chalet"];

// Seeds demo data into the CURRENT mongoose connection. Returns { seeded: boolean }.
async function seedDatabase({ reset = false } = {}) {
  if (reset) {
    await Promise.all([User, Property, Amenity, Inquiry, Favorite, ViewingAppointment, Message, Notification, RefreshToken].map((m) => m.deleteMany({})));
    console.log("Collections cleared");
  } else if (await User.exists({ email: "admin@estatehub.com" })) {
    console.log("Demo data already present. Use `npm run seed:reset` to rebuild.");
    return { seeded: false };
  }

  const password = await bcrypt.hash(PASSWORD, 12);
  const [admin, agent1, agent2, buyer1, buyer2, buyer3] = await User.create([
    { name: "Site Admin", email: "admin@estatehub.com", password, role: "Admin", phone: "+20 100 000 0001" },
    { name: "Omar Hassan", email: "agent@estatehub.com", password, role: "Agent", phone: "+20 100 000 0002" },
    { name: "Laila Mansour", email: "agent2@estatehub.com", password, role: "Agent", phone: "+20 100 000 0003" },
    { name: "Ahmed Samir", email: "buyer@estatehub.com", password, role: "Buyer", phone: "+20 100 000 0004" },
    { name: "Mona Adel", email: "buyer2@estatehub.com", password, role: "Buyer", phone: "+20 100 000 0005" },
    { name: "Karim Nabil", email: "buyer3@estatehub.com", password, role: "Buyer", phone: "+20 100 000 0006" },
  ]);

  const amenities = await Amenity.insertMany(AMENITIES.map(([name, icon]) => ({ name, icon })));
  const pick = (i, n) => Array.from({ length: n }, (_, k) => amenities[(i + k * 3) % amenities.length]._id);

  const props = [];
  for (let i = 0; i < 28; i++) {
    const city = CITIES[i % CITIES.length];
    const type = TYPES[i % TYPES.length];
    const listing = i % 3 === 0 ? "Rent" : "Sale";
    const beds = type === "Land" || type === "Office" ? 0 : 1 + (i % 5);
    props.push({
      title: `${beds ? beds + "-Bedroom " : ""}${type} in ${city.name}`,
      description: `A well-located ${type.toLowerCase()} in ${city.name} with modern finishes, great natural light and easy access to schools, shops and public transport.`,
      price: listing === "Rent" ? 6000 + (i % 7) * 2500 : 80000 + (i % 11) * 45000,
      propertyType: type,
      listingType: listing,
      status: i % 9 === 8 ? (listing === "Rent" ? "Rented" : "Sold") : "Available",
      location: city.name,
      coordinates: { lat: city.lat + (i % 5) * 0.004, lng: city.lng + (i % 4) * 0.004 },
      bedrooms: beds,
      bathrooms: beds ? 1 + (i % 3) : 1,
      area: 60 + (i % 10) * 25,
      image: `https://picsum.photos/seed/estatehub-${i}/900/600`,
      images: [1, 2, 3].map((k) => `https://picsum.photos/seed/estatehub-${i}-${k}/900/600`),
      amenities: pick(i, 3 + (i % 3)),
      createdBy: i % 2 ? agent1._id : agent2._id,
      createdAt: new Date(Date.now() - i * 4 * day),
    });
  }
  const properties = await Property.insertMany(props);

  await Favorite.insertMany([
    { user: buyer1._id, property: properties[0]._id }, { user: buyer1._id, property: properties[3]._id },
    { user: buyer2._id, property: properties[1]._id }, { user: buyer3._id, property: properties[2]._id },
  ]);

  await Inquiry.insertMany([
    { property: properties[1]._id, user: buyer1._id, agent: properties[1].createdBy, message: "Is this still available? I'd like more details about the payment plan.", status: "Pending" },
    { property: properties[3]._id, user: buyer1._id, agent: properties[3].createdBy, message: "Can the price be negotiated?", status: "Contacted" },
    { property: properties[0]._id, user: buyer2._id, agent: properties[0].createdBy, message: "Interested in renting for 12 months.", status: "Viewing Scheduled" },
  ]);

  await ViewingAppointment.insertMany([
    { property: properties[1]._id, client: buyer1._id, agent: properties[1].createdBy, date: new Date(Date.now() + 1.5 * day), status: "Confirmed", note: "Prefer the afternoon" },
    { property: properties[0]._id, client: buyer2._id, agent: properties[0].createdBy, date: new Date(Date.now() + 4 * day), status: "Pending" },
    { property: properties[2]._id, client: buyer3._id, agent: properties[2].createdBy, date: new Date(Date.now() - 20 * day), status: "Completed" },
    { property: properties[4]._id, client: buyer1._id, agent: properties[4].createdBy, date: new Date(Date.now() - 50 * day), status: "Completed" },
    { property: properties[5]._id, client: buyer2._id, agent: properties[5].createdBy, date: new Date(Date.now() - 80 * day), status: "Cancelled" },
  ]);

  await Message.insertMany([
    { sender: buyer1._id, recipient: agent1._id, property: properties[1]._id, body: "Hi, is the viewing on Thursday still OK?", readAt: new Date() },
    { sender: agent1._id, recipient: buyer1._id, property: properties[1]._id, body: "Yes, see you at 4 PM!" },
  ]);

  console.log(`Seeded: ${await User.countDocuments()} users, ${properties.length} properties, ${amenities.length} amenities.`);
  console.log(`Demo logins (password: ${PASSWORD}): admin@estatehub.com / agent@estatehub.com / buyer@estatehub.com`);
  return { seeded: true };
}

module.exports = { seedDatabase };

if (require.main === module) {
  (async () => {
    if (!process.env.MONGO_URI) throw new Error("MONGO_URI is not set");
    await mongoose.connect(process.env.MONGO_URI);
    await seedDatabase({ reset: process.argv.includes("--reset") });
    await mongoose.disconnect();
  })().catch((e) => { console.error(e); process.exit(1); });
}
