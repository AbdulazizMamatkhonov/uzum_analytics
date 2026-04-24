import React, { useState } from "react";
import axios from "axios";
import { toast } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";

const Scraper = () => {
  const [categoryId, setCategoryId] = useState("");
  const [searchText, setSearchText] = useState("");
  const [searchType, setSearchType] = useState("category"); // 'category' or 'text'
  const [isLoading, setIsLoading] = useState(false);
  const [progress, setProgress] = useState(null);

  const handleScrape = async () => {
    if (!categoryId && !searchText) {
      toast.error("Please enter a category ID or search text");
      return;
    }

    setIsLoading(true);
    setProgress({ message: "Starting scraping process..." });

    try {
      const response = await axios.post("/api/scrape", {
        categoryId: searchType === "category" ? categoryId : null,
        searchText: searchType === "text" ? searchText : null,
        searchType,
      });

      toast.success("Scraping started successfully!");
      console.log("Scraping response:", response.data);
    } catch (error) {
      console.error("Error starting scraping:", error);
      toast.error(
        error.response?.data?.message || "Error starting scraping process"
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleGetItems = async () => {
    if (!categoryId && !searchText) {
      toast.error("Please enter a category ID or search text");
      return;
    }

    setIsLoading(true);
    setProgress({ message: "Fetching items..." });

    try {
      const response = await axios.post("/api/items", {
        categoryId: searchType === "category" ? categoryId : null,
        searchText: searchType === "text" ? searchText : null,
        searchType,
      });

      toast.success("Items fetched successfully!");
      console.log("Items response:", response.data);

      // Update progress with the response data
      setProgress({
        message: `Found ${response.data.totalProducts} products`,
        details: response.data,
      });
    } catch (error) {
      console.error("Error fetching items:", error);
      toast.error(error.response?.data?.error || "Error fetching items");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="p-4">
      <h2 className="text-2xl font-bold mb-4">Product Scraper</h2>

      <div className="mb-4">
        <label className="block mb-2">Search Type:</label>
        <select
          value={searchType}
          onChange={(e) => setSearchType(e.target.value)}
          className="w-full p-2 border rounded"
        >
          <option value="category">Category ID</option>
          <option value="text">Search Text</option>
        </select>
      </div>

      {searchType === "category" ? (
        <div className="mb-4">
          <label className="block mb-2">Category ID:</label>
          <input
            type="text"
            value={categoryId}
            onChange={(e) => setCategoryId(e.target.value)}
            placeholder="Enter category ID"
            className="w-full p-2 border rounded"
          />
        </div>
      ) : (
        <div className="mb-4">
          <label className="block mb-2">Search Text:</label>
          <input
            type="text"
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            placeholder="Enter search text"
            className="w-full p-2 border rounded"
          />
        </div>
      )}

      <div className="flex space-x-4 mb-4">
        <button
          onClick={handleScrape}
          disabled={isLoading}
          className="bg-blue-500 text-white px-4 py-2 rounded hover:bg-blue-600 disabled:bg-gray-400"
        >
          {isLoading ? "Scraping..." : "Start Scraping"}
        </button>
        <button
          onClick={handleGetItems}
          disabled={isLoading}
          className="bg-green-500 text-white px-4 py-2 rounded hover:bg-green-600 disabled:bg-gray-400"
        >
          {isLoading ? "Fetching..." : "Get Items"}
        </button>
      </div>

      {progress && (
        <div className="mt-4 p-4 bg-gray-100 rounded">
          <h3 className="font-bold mb-2">Progress</h3>
          <p>{progress.message}</p>
          {progress.details && (
            <div className="mt-2">
              <p>Total Products: {progress.details.totalProducts}</p>
              <p>Failed Products: {progress.details.failedProducts}</p>
              <p>Duration: {progress.details.duration}</p>
              <p>Status: {progress.details.status}</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default Scraper;
