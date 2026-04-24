import React, { useState, useEffect, useCallback, useRef } from "react";
import { useParams, useNavigate } from "react-router-dom";
import "./ProductsList.css";

const ProductsList = () => {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 20,
    total: 0,
    totalPages: 0,
  });
  const [filters, setFilters] = useState({
    minPrice: "",
    maxPrice: "",
    minRating: "",
    officialOnly: false,
  });
  const { categoryId } = useParams();
  const navigate = useNavigate();
  const [searchQuery, setSearchQuery] = useState("");
  const searchTimeoutRef = useRef(null);

  const fetchProducts = useCallback(
    async (page = 1, filterParams = {}, search = "") => {
      try {
        setLoading(true);
        const queryParams = new URLSearchParams({
          page,
          limit: pagination.limit,
          search,
          ...filterParams,
        });

        const response = await fetch(
          `http://localhost:4000/api/products/category/${encodeURIComponent(
            categoryId
          )}?${queryParams}`
        );

        if (!response.ok) {
          throw new Error("Failed to fetch products");
        }

        const data = await response.json();
        setProducts(data.products);
        setPagination(data.pagination);
      } catch (err) {
        console.error("Error fetching products:", err);
        setError(err.message);
      } finally {
        setLoading(false);
      }
    },
    [categoryId, pagination.limit]
  );

  useEffect(() => {
    fetchProducts(1, filters, searchQuery);
  }, [fetchProducts, filters]);

  const handlePageChange = (newPage) => {
    fetchProducts(newPage, filters, searchQuery);
  };

  const handleFilterChange = (e) => {
    const { name, value, type, checked } = e.target;
    const newValue = type === "checkbox" ? checked : value;

    setFilters((prev) => ({
      ...prev,
      [name]: newValue,
    }));
  };

  const applyFilters = () => {
    fetchProducts(1, filters, searchQuery);
  };

  const handleProductClick = (productId) => {
    navigate(`/products/${productId}`);
  };

  const handleSearchChange = (e) => {
    const newSearchQuery = e.target.value;
    setSearchQuery(newSearchQuery);

    // Clear the previous timeout
    if (searchTimeoutRef.current) {
      clearTimeout(searchTimeoutRef.current);
    }

    // Set a new timeout to fetch products after 500ms of no typing
    searchTimeoutRef.current = setTimeout(() => {
      fetchProducts(1, filters, newSearchQuery);
    }, 500);
  };

  // Cleanup timeout on component unmount
  useEffect(() => {
    return () => {
      if (searchTimeoutRef.current) {
        clearTimeout(searchTimeoutRef.current);
      }
    };
  }, []);

  if (loading) return <div className="loading">Loading products...</div>;
  if (error) return <div className="error">Error: {error}</div>;

  return (
    <div className="products-container">
      <h2>Products</h2>

      <div className="search-container">
        <input
          type="text"
          placeholder="Search products..."
          value={searchQuery}
          onChange={handleSearchChange}
          className="search-input"
        />
      </div>

      <div className="filters">
        <div className="filter-group">
          <label>
            Min Price:
            <input
              type="number"
              name="minPrice"
              value={filters.minPrice}
              onChange={handleFilterChange}
              placeholder="Min price"
            />
          </label>
          <label>
            Max Price:
            <input
              type="number"
              name="maxPrice"
              value={filters.maxPrice}
              onChange={handleFilterChange}
              placeholder="Max price"
            />
          </label>
        </div>
        <div className="filter-group">
          <label>
            Min Rating:
            <input
              type="number"
              name="minRating"
              value={filters.minRating}
              onChange={handleFilterChange}
              placeholder="Min rating"
              min="0"
              max="5"
              step="0.1"
            />
          </label>
          <label className="checkbox-label">
            Official Shops Only:
            <input
              type="checkbox"
              name="officialOnly"
              checked={filters.officialOnly}
              onChange={handleFilterChange}
            />
          </label>
        </div>
        <button onClick={applyFilters} className="apply-filters">
          Apply Filters
        </button>
      </div>

      <div className="products-grid">
        {products.map((product) => (
          <div
            key={product.id}
            className="product-card"
            onClick={() => handleProductClick(product.id)}
          >
            <div className="product-image">
              {/* Add image if available */}
              <div className="placeholder-image">Image</div>
            </div>
            <div className="product-info">
              <h3>{product.title}</h3>
              <div className="product-meta">
                <span className="price">
                  {product.minSellPrice.toLocaleString()} so'm
                </span>
                {product.minFullPrice > product.minSellPrice && (
                  <span className="original-price">
                    {product.minFullPrice.toLocaleString()} so'm
                  </span>
                )}
              </div>
              <div className="product-stats">
                <span className="rating">⭐ {product.rating || "N/A"}</span>
                <span className="orders">
                  Orders: {product.ordersQuantity || 0}
                </span>
                <span className="weekly-sales">
                  Weekly Sales: {product.weeklySales || 0}
                </span>
              </div>
              <div className="shop-info">
                <span className="shop-name">{product.shop?.title}</span>
                {product.shop?.official && (
                  <span className="official-badge">Official</span>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>

      <div className="pagination">
        <button
          onClick={() => handlePageChange(pagination.page - 1)}
          disabled={pagination.page === 1}
        >
          Previous
        </button>
        <span>
          Page {pagination.page} of {pagination.totalPages}
        </span>
        <button
          onClick={() => handlePageChange(pagination.page + 1)}
          disabled={pagination.page === pagination.totalPages}
        >
          Next
        </button>
      </div>
    </div>
  );
};

export default ProductsList;
