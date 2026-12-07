import { doc, setDoc } from "firebase/firestore";
import { db } from "./src/utils/firebase.js";

// Mock localStorage for Node environment
global.localStorage = {
  getItem: () => null,
  setItem: () => {}
};

import { monuments } from "./src/data/monuments.js";

async function seedData() {
  console.log(`Starting migration of ${monuments.length} monuments to Firebase...`);
  let successCount = 0;
  
  for (const monument of monuments) {
    try {
      // Use the monument's ID as the document ID in Firestore
      await setDoc(doc(db, "monuments", monument.id), monument);
      successCount++;
      process.stdout.write(`\rUploaded: ${successCount}/${monuments.length}`);
    } catch (error) {
      console.error(`\nFailed to upload ${monument.name}:`, error);
    }
  }
  
  console.log(`\n\n✅ Successfully seeded ${successCount} monuments to Firestore!`);
  process.exit(0);
}

seedData();
