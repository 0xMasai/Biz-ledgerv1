const fs = require("fs");
const path = require("path");

function checkFile(filePath, description) {
  if (!fs.existsSync(filePath)) {
    console.warn(`❌ Missing ${description}: ${filePath}`);
  } else {
    console.log(`✅ Found ${description}`);
  }
}

// 1️⃣ Entry point check
checkFile(path.resolve(__dirname, "index.js"), "Expo Router entry file");

// 2️⃣ Firebase config
checkFile(
  path.resolve(__dirname, "android/app/google-services.json"),
  "Firebase Android config"
);

// 3️⃣ Fonts
const fontsDir = path.resolve(__dirname, "assets/fonts");
if (!fs.existsSync(fontsDir)) {
  console.warn(`❌ Fonts folder missing: ${fontsDir}`);
} else {
  const fonts = fs.readdirSync(fontsDir).filter((f) => f.endsWith(".ttf"));
  if (fonts.length === 0) {
    console.warn("❌ No .ttf fonts found in assets/fonts");
  } else {
    console.log(`✅ Found ${fonts.length} fonts`);
  }
}

// 4️⃣ react-native.config.js
checkFile(path.resolve(__dirname, "react-native.config.js"), "react-native.config.js");

// 5️⃣ Android SDK / Gradle hints
console.log("ℹ️ Make sure Android compileSdk, targetSdk, minSdk match your EAS build profile.");

// Optional: Node version check
const requiredNode = "18";
const currentNode = process.versions.node.split(".")[0];
if (currentNode < requiredNode) {
  console.warn(`⚠️ Node version ${currentNode} detected. Recommended: ${requiredNode}+`);
} else {
  console.log(`✅ Node version ${currentNode} OK`);
}

console.log("\n✅ Pre-build check done. Fix any ❌ warnings before building!");
