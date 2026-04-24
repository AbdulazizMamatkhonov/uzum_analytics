import React, { useState } from "react";

const CategoryForm = () => {
  const [categoryId, setCategoryId] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [message, setMessage] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();
    console.log("🔄 Submitting category ID:", categoryId);
    setIsLoading(true);
    setMessage("");

    try {
      console.log("📡 Making request to http://localhost:4000/api/scrape");
      const response = await fetch("http://localhost:4000/api/scrape", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ categoryId }),
      });

      const data = await response.json();
      console.log("📥 Received response:", data);

      if (response.ok) {
        setMessage("Scraping started successfully!");
      } else {
        setMessage(data.error || "Failed to start scraping");
      }
    } catch (error) {
      console.error("❌ Error:", error);
      setMessage("Error connecting to the server");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="category-form">
      <h2>Start Scraping</h2>
      <form onSubmit={handleSubmit}>
        <div className="form-group">
          <label htmlFor="categoryId">Category ID:</label>
          <input
            type="text"
            id="categoryId"
            value={categoryId}
            onChange={(e) => setCategoryId(e.target.value)}
            required
            placeholder="Enter category ID"
          />
        </div>
        <button type="submit" disabled={isLoading}>
          {isLoading ? "Starting..." : "Start Scraping"}
        </button>
      </form>

      {message && (
        <div
          className={`message ${
            message.includes("success") ? "success" : "error"
          }`}
        >
          {message}
        </div>
      )}
    </div>
  );
};

export default CategoryForm;
