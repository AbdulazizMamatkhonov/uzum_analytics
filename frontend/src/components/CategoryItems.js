import React, { useState } from "react";

const CategoryItems = () => {
  const [categoryId, setCategoryId] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [items, setItems] = useState([]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    console.log("🔄 Submitting category ID:", categoryId);
    setIsLoading(true);
    setMessage("");
    setItems([]);

    try {
      console.log("📡 Making request to http://localhost:5000/api/items");
      const response = await fetch("http://localhost:4000/api/items", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ categoryId }),
      });

      const data = await response.json();
      console.log("📥 Received response:", data);

      if (response.ok) {
        setItems(data.items || []);
        setMessage("Items retrieved successfully!");
      } else {
        setMessage(data.error || "Failed to retrieve items");
      }
    } catch (error) {
      console.error("❌ Error:", error);
      setMessage("Error connecting to the server");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="category-items">
      <h2>Get Category Items</h2>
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
          {isLoading ? "Loading..." : "Get Items"}
        </button>
      </form>

      {message && (
        <div className={message.includes("success") ? "success" : "error"}>
          {message}
        </div>
      )}

      {items.length > 0 && (
        <div className="items-list">
          <h3>Found {items.length} items:</h3>
          <ul>
            {items.map((item, index) => (
              <li key={index}>{item}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
};

export default CategoryItems;
