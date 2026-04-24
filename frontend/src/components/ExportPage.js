import React, { useState, useEffect } from "react";
import "./ExportPage.css";

const ExportPage = () => {
  const [categories, setCategories] = useState([]);
  const [selectedCategory, setSelectedCategory] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    const fetchCategories = async () => {
      try {
        const response = await fetch(
          "http://localhost:4000/api/products/product-categories"
        );
        if (!response.ok) {
          throw new Error("Failed to fetch categories");
        }
        const data = await response.json();
        setCategories(data);
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };

    fetchCategories();
  }, []);

  const handleExport = async () => {
    if (!selectedCategory) {
      setError("Please select a category");
      return;
    }

    try {
      setExporting(true);
      setError(null);

      // The backend will handle the actual export
      const response = await fetch(
        `http://localhost:4000/api/export/export-products/${selectedCategory}`,
        {
          method: "GET",
        }
      );

      if (!response.ok) {
        throw new Error("Export failed");
      }

      // Get the blob from the response
      const blob = await response.blob();

      // Create a download link
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `products_${selectedCategory}.xlsx`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
    } catch (err) {
      setError(err.message);
    } finally {
      setExporting(false);
    }
  };

  if (loading) {
    return (
      <div className="export-page">
        <div className="loading-container">
          <div className="loading-spinner"></div>
          <p>Loading categories...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="export-page">
      <div className="export-container">
        <h1>Export Products</h1>
        <p className="export-description">
          Select a category to export products in Excel format
        </p>

        <div className="category-selector">
          <label htmlFor="category">Select Category:</label>
          <select
            id="category"
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            className="category-dropdown"
          >
            <option value="">Choose a category</option>
            {categories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.title}
              </option>
            ))}
          </select>
        </div>

        {error && <div className="error-message">{error}</div>}

        <button
          className="export-button"
          onClick={handleExport}
          disabled={!selectedCategory || exporting}
        >
          {exporting ? (
            <>
              <div className="export-spinner"></div>
              Exporting...
            </>
          ) : (
            "Export to Excel"
          )}
        </button>

        <div className="export-info">
          <h3>Export Information</h3>
          <ul>
            <li>Exports all products from the selected category</li>
            <li>File will be downloaded in Excel format (.xlsx)</li>
            <li>Includes product details, prices, and specifications</li>
          </ul>
        </div>
      </div>
    </div>
  );
};

export default ExportPage;
