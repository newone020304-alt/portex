const path = require('path');
const { MongoClient } = require(path.resolve(__dirname, '../../apps/api/node_modules/mongodb'));

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb+srv://adityaaajha020304_db_user:54tPHf40PuF3LFy4@cluster0.ftrftuy.mongodb.net/portex?retryWrites=true&w=majority';
const DB_NAME = 'portex';

async function runMongoDBQueries() {
  const client = new MongoClient(MONGODB_URI);
  try {
    await client.connect();
    const db = client.db(DB_NAME);

    console.log('================================================================');
    console.log('   PORTEX MongoDB Atlas Database Operational Report');
    console.log('================================================================\n');

    // 1. City & Zones
    const city = await db.collection('cities').findOne({ code: 'DEL' });
    const zonesCount = await db.collection('service_zones').countDocuments();
    console.log(`📍 Active City: ${city?.name} (${city?.code}) · ${zonesCount} Geofenced Zones`);

    // 2. Pricing Rules for all 6 vehicle types
    console.log('\n🚚 6 Delhi Vehicle Pricing Tiers:');
    const pricing = await db.collection('pricing_rules').find({ cityCode: 'DEL' }).sort({ baseFare: 1 }).toArray();
    pricing.forEach((p) => {
      console.log(`  - [${p.vehicleType}] ${p.name}: Base ₹${p.baseFare} (incl ${p.includedKm}km), ₹${p.perKmRate}/km, Min ₹${p.minFare}, Cap ${p.capacityKg}kg`);
    });

    // 3. Online Drivers & Fleet
    console.log('\n🚖 Online Delhi Driver Partners:');
    const drivers = await db.collection('driver_profiles').find({ isOnline: true }).toArray();
    drivers.forEach((d) => {
      console.log(`  - ${d.name} | ${d.vehicleType} (${d.registrationNumber}) | Rating: ★${d.rating} | Trips: ${d.totalTrips}`);
    });

    // 4. Geospatial 2dsphere proximity search (near Connaught Place [77.2177, 28.6304])
    console.log('\n🌐 Geospatial Proximity Search ($near within 10km of Connaught Place):');
    const nearDrivers = await db.collection('driver_profiles').find({
      isOnline: true,
      location: {
        $near: {
          $geometry: {
            type: 'Point',
            coordinates: [77.2177, 28.6304],
          },
          $maxDistance: 10000,
        },
      },
    }).toArray();

    nearDrivers.forEach((d, i) => {
      console.log(`  ${i + 1}. ${d.name} (${d.vehicleType} - ${d.registrationNumber}) [Lng: ${d.location.coordinates[0]}, Lat: ${d.location.coordinates[1]}]`);
    });

    console.log('\n================================================================');
    console.log('   Report Complete · Cluster is Live & Healthy');
    console.log('================================================================');
  } finally {
    await client.close();
  }
}

runMongoDBQueries();
