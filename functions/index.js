const functions = require("firebase-functions");
const app = require("./server/server");

// Export the express app as a Firebase Cloud Function
exports.app = functions.https.onRequest(app);
