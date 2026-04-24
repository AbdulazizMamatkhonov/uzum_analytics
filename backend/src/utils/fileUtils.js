const fs = require("fs");
const path = require("path");
const config = require("../config/config");

// Queue for file operations to prevent blocking
const fileOperationQueue = [];
let isProcessingQueue = false;

// Process the file operation queue
async function processFileOperationQueue() {
  if (isProcessingQueue || fileOperationQueue.length === 0) return;

  isProcessingQueue = true;

  try {
    const operation = fileOperationQueue.shift();
    await operation();
  } catch (error) {
    console.error("Error processing file operation:", error);
  } finally {
    isProcessingQueue = false;

    // Process next operation if any
    if (fileOperationQueue.length > 0) {
      // Use setImmediate to prevent stack overflow with large queues
      setImmediate(processFileOperationQueue);
    }
  }
}

// Add operation to queue
function queueFileOperation(operation) {
  fileOperationQueue.push(operation);
  processFileOperationQueue();
}

// Buffer for batching writes
let writeBuffer = [];
let lastFlushTime = Date.now();
const FLUSH_INTERVAL = 5000; // Flush every 5 seconds
const MAX_BUFFER_SIZE = 100; // Max items in buffer before forcing flush

// Flush the buffer to disk
async function flushBuffer() {
  if (writeBuffer.length === 0) return;

  const itemsToWrite = [...writeBuffer];
  writeBuffer = [];
  lastFlushTime = Date.now();

  try {
    const resultsPath = path.join(__dirname, "..", "..", config.RESULTS_FILE);
    const dir = path.dirname(resultsPath);

    // Ensure directory exists
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }

    // Read existing data
    let existingData = [];
    if (fs.existsSync(resultsPath)) {
      try {
        const fileContent = fs.readFileSync(resultsPath, "utf8");
        existingData = fileContent ? JSON.parse(fileContent) : [];
      } catch (error) {
        console.error("Error reading results file:", error);
        // If file is corrupted, start fresh
        existingData = [];
      }
    }

    // Append new data
    const updatedData = [...existingData, ...itemsToWrite];

    // Write to temporary file first
    const tempPath = `${resultsPath}.tmp`;
    fs.writeFileSync(tempPath, JSON.stringify(updatedData, null, 2));

    // Rename temp file to actual file (atomic operation)
    fs.renameSync(tempPath, resultsPath);

    console.log(
      `Flushed ${itemsToWrite.length} items to file. Total items: ${updatedData.length}`
    );
  } catch (error) {
    console.error("Error flushing buffer:", error);
    // Put items back in buffer to retry later
    writeBuffer = [...itemsToWrite, ...writeBuffer];
  }
}

// Set up periodic buffer flushing
setInterval(() => {
  if (writeBuffer.length > 0 && Date.now() - lastFlushTime > FLUSH_INTERVAL) {
    queueFileOperation(flushBuffer);
  }
}, FLUSH_INTERVAL);

// Check if a product is active based on certain criteria
function isActiveProduct(product) {
  if (!product || !product.title) {
    return false;
  }

  // Check if the product has a valid price
  if (!product.minSellPrice || product.minSellPrice === 0) {
    return false;
  }

  // Check if the product has a description or orders
  if (product.shortDescription && product.shortDescription.trim() !== "") {
    return true;
  }

  if (product.ordersQuantity && product.ordersQuantity > 0) {
    return true;
  }

  // Default to false if none of the conditions are met
  return false;
}

// Append a product to the results file - NON-BLOCKING version
function appendProductToFile(product) {
  if (!product || !product.id) {
    console.error("Invalid product data, cannot append to file");
    return false;
  }

  // Add to buffer
  writeBuffer.push(product);

  // Force flush if buffer is too large
  if (writeBuffer.length >= MAX_BUFFER_SIZE) {
    queueFileOperation(flushBuffer);
  }

  return true;
}

// Save progress to a file
async function saveProgress(lastProcessedId) {
  return new Promise((resolve, reject) => {
    queueFileOperation(async () => {
      try {
        const progressPath = path.join(
          __dirname,
          "..",
          "..",
          config.PROGRESS_FILE
        );
        fs.writeFileSync(progressPath, JSON.stringify({ lastProcessedId }));
        console.log(`Progress saved: last processed ID = ${lastProcessedId}`);
        resolve();
      } catch (error) {
        console.error("Error saving progress:", error);
        reject(error);
      }
    });
  });
}

// Load progress from a file
function loadProgress() {
  try {
    const progressPath = path.join(__dirname, "..", "..", config.PROGRESS_FILE);
    if (fs.existsSync(progressPath)) {
      const progressData = JSON.parse(fs.readFileSync(progressPath, "utf8"));
      return progressData.lastProcessedId || config.START_ID;
    }
  } catch (error) {
    console.error("Error loading progress:", error);
  }
  return config.START_ID;
}

// Flush any remaining data in the buffer
async function flushRemainingData() {
  if (writeBuffer.length > 0) {
    await new Promise((resolve) => {
      queueFileOperation(async () => {
        await flushBuffer();
        resolve();
      });
    });
  }
}

module.exports = {
  isActiveProduct,
  appendProductToFile,
  saveProgress,
  loadProgress,
  flushRemainingData,
};
