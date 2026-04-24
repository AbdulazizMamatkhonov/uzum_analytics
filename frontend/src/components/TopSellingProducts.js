import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import "./TopSellingProducts.css";

const TopSellingProducts = () => {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);
  const [totalProducts, setTotalProducts] = useState(0);
  const navigate = useNavigate();

  useEffect(() => {
    const fetchTopSellingProducts = async () => {
      try {
        setLoading(true);
        setError(null);
        const response = await fetch(
          `http://localhost:4000/api/products/top-selling?limit=${limit}`
        );

        if (!response.ok) {
          throw new Error("Failed to fetch top selling products");
        }

        const data = await response.json();
        setProducts(data);
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };

    fetchTopSellingProducts();
  }, [limit]);

  const handleProductClick = (productId) => {
    navigate(`/products/${productId}`);
  };

  if (loading) {
    return <div className="loading">Loading top selling products...</div>;
  }

  if (error) {
    return <div className="error">Error: {error}</div>;
  }

  return (
    <div className="top-selling-products">
      <h2>Top Selling Products</h2>
      <div className="products-grid">
        {products.map((product) => (
          <div
            key={product.id}
            className="product-card"
            onClick={() => handleProductClick(product.id)}
          >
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
    </div>
  );
};

export default TopSellingProducts;
