import React, { useState, useEffect } from "react";
import { useParams, Link } from "react-router-dom";
import "./ShopProducts.css";

const ShopProducts = () => {
  const { shopId } = useParams();
  const [products, setProducts] = useState([]);
  const [shopInfo, setShopInfo] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 20,
    total: 0,
    totalPages: 0,
  });

  useEffect(() => {
    const fetchShopProducts = async () => {
      try {
        setLoading(true);
        const response = await fetch(
          `http://localhost:4000/api/products/shop/${shopId}?page=${pagination.page}&limit=${pagination.limit}`
        );

        if (!response.ok) {
          throw new Error("Failed to fetch shop products");
        }

        const data = await response.json();
        setProducts(data.products);
        setPagination({
          ...pagination,
          total: data.pagination.total,
          totalPages: data.pagination.totalPages,
        });
        setShopInfo(data.shopInfo);
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };

    fetchShopProducts();
  }, [shopId, pagination.page, pagination.limit]);

  const handlePageChange = (newPage) => {
    setPagination({ ...pagination, page: newPage });
    window.scrollTo(0, 0);
  };

  if (loading) {
    return (
      <div className="shop-products-loading">Loading shop products...</div>
    );
  }

  if (error) {
    return <div className="shop-products-error">{error}</div>;
  }

  return (
    <div className="shop-products">
      {shopInfo && (
        <div className="shop-header">
          <h1>{shopInfo.title}</h1>
          <div className="shop-meta">
            <span className="shop-rating">⭐ {shopInfo.rating || "N/A"}</span>
            {shopInfo.official && (
              <span className="official-badge">Official Store</span>
            )}
          </div>
        </div>
      )}

      <div className="products-grid">
        {products.map((product) => (
          <Link
            to={`/products/${product.id}`}
            key={product.id}
            className="product-card"
          >
            <h3>{product.title}</h3>
            <div className="product-stats">
              <span className="product-price">
                {product.minSellPrice.toLocaleString()} so'm
              </span>
              <div className="product-metrics">
                <span className="rating">⭐ {product.rating || "N/A"}</span>
                <span className="orders">
                  {product.ordersQuantity || 0} orders
                </span>
                {product.weeklySales > 0 && (
                  <span className="weekly-sales">
                    {product.weeklySales} sold this week
                  </span>
                )}
              </div>
            </div>
          </Link>
        ))}
      </div>

      {pagination.totalPages > 1 && (
        <div className="pagination">
          <button
            onClick={() => handlePageChange(pagination.page - 1)}
            disabled={pagination.page === 1}
            className="pagination-button"
          >
            Previous
          </button>
          <span className="page-info">
            Page {pagination.page} of {pagination.totalPages}
          </span>
          <button
            onClick={() => handlePageChange(pagination.page + 1)}
            disabled={pagination.page === pagination.totalPages}
            className="pagination-button"
          >
            Next
          </button>
        </div>
      )}
    </div>
  );
};

export default ShopProducts;
