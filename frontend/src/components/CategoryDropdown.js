import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import "./CategoryDropdown.css";

const CategoryDropdown = () => {
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [selectedCategory, setSelectedCategory] = useState("");
  const navigate = useNavigate();

  useEffect(() => {
    const fetchCategories = async () => {
      try {
        setLoading(true);
        const response = await fetch(
          "http://localhost:4000/api/products/product-categories"
        );
        if (!response.ok) {
          throw new Error("Failed to fetch categories");
        }
        const data = await response.json();
        setCategories(data);
      } catch (err) {
        console.error("Error fetching categories:", err);
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };

    fetchCategories();
  }, []);

  const handleCategoryChange = (e) => {
    const categoryTitle = e.target.value;
    setSelectedCategory(categoryTitle);
    if (categoryTitle) {
      navigate(`/products/category/${encodeURIComponent(categoryTitle)}`);
    }
  };

  if (loading) return <div className="loading">Loading categories...</div>;
  if (error) return <div className="error">Error: {error}</div>;
  if (!categories || categories.length === 0)
    return <div className="no-categories">No categories available</div>;

  return (
    <div className="category-dropdown">
      <label htmlFor="category-select">Select Category:</label>
      <select
        id="category-select"
        value={selectedCategory}
        onChange={handleCategoryChange}
        className="category-select"
      >
        <option value="">Choose a category</option>
        {categories.map((category) => (
          <option key={category.title} value={category.title}>
            {category.title}
          </option>
        ))}
      </select>
    </div>
  );
};

export default CategoryDropdown;
