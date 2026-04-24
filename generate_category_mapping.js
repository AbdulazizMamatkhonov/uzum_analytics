const fs = require("fs");
const path = require("path");

// Read the cats.txt file
const catsFile = path.join(__dirname, "cats.txt");
const outputFile = path.join(__dirname, "category_mapping.json");

try {
  // Read the file
  const data = fs.readFileSync(catsFile, "utf8");

  // Split into lines and process each line
  const lines = data.split("\n");
  const mapping = {};

  lines.forEach((line) => {
    // Split by tab and trim whitespace
    const [id, name] = line.split("\t").map((item) => item.trim());

    // Only add if we have both ID and name
    if (id && name) {
      mapping[id] = name;
    }
  });

  // Write to output file
  fs.writeFileSync(outputFile, JSON.stringify(mapping, null, 2));
  console.log(
    `Successfully generated category mapping with ${
      Object.keys(mapping).length
    } categories`
  );
} catch (err) {
  console.error("Error processing categories:", err);
}
