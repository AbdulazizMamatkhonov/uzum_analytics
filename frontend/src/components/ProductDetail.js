import React, { useState, useEffect } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import SimilarProducts from "./SimilarProducts";
import "./ProductDetail.css";

const ProductDetail = () => {
  const [product, setProduct] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [selectedSku, setSelectedSku] = useState(null);
  const [specKeys, setSpecKeys] = useState([]);
  const { productId } = useParams();
  const navigate = useNavigate();
  const [isDescriptionExpanded, setIsDescriptionExpanded] = useState(false);

  // Helper function to format price in so'm
  const formatPrice = (price) => {
    return `${price.toLocaleString()} so'm`;
  };

  useEffect(() => {
    const fetchProduct = async () => {
      try {
        setLoading(true);
        const response = await fetch(
          `http://localhost:4000/api/products/detail/${productId}`
        );
        if (!response.ok) {
          throw new Error("Failed to fetch product");
        }
        const data = await response.json();
        setProduct(data);

        // Get all unique specification keys from all SKUs and sort them
        if (data.skus && data.skus.length > 0) {
          const allKeys = new Set();
          data.skus.forEach((sku) => {
            if (sku.properties) {
              Object.keys(sku.properties).forEach((key) => allKeys.add(key));
            }
          });
          setSpecKeys(Array.from(allKeys).sort());
          setSelectedSku(data.skus[0]);
        }
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };

    fetchProduct();
  }, [productId]);

  const toggleDescription = () => {
    setIsDescriptionExpanded(!isDescriptionExpanded);
  };

  const handleSkuClick = (sku) => {
    setSelectedSku(sku);
  };

  // Helper function to get differentiating value (e.g., color)
  const getDifferentiatingValue = (sku) => {
    if (!sku.properties) return null;
    // Look for the "Rang" property first
    if (sku.properties["Rang"]) {
      return sku.properties["Rang"];
    }
    // If no Rang property, return the first different value
    const firstDiff = Object.entries(sku.properties).find(([key, value]) => {
      return product.skus.some(
        (otherSku) =>
          otherSku.id !== sku.id &&
          otherSku.properties &&
          otherSku.properties[key] !== value
      );
    });
    return firstDiff ? firstDiff[1] : null;
  };

  const getPriceDifference = (sku) => {
    if (!selectedSku || !sku) return null;
    const difference = sku.sellPrice - selectedSku.sellPrice;
    if (difference === 0) return null;
    return {
      value: Math.abs(difference),
      isHigher: difference > 0,
    };
  };

  if (loading) {
    return <div className="loading">Loading product details...</div>;
  }

  if (error) {
    return (
      <div className="error">
        <p>{error}</p>
        <button onClick={() => navigate(-1)}>Go Back</button>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="error">
        <p>Product not found</p>
        <button onClick={() => navigate(-1)}>Go Back</button>
      </div>
    );
  }

  return (
    <div className="product-detail">
      <button className="back-button" onClick={() => navigate(-1)}>
        ← Back
      </button>

      <div className="product-main">
        <h1 className="product-title">{product.title}</h1>

        <div className="product-stats">
          <div className="stat-item">
            <span className="rating">⭐ {product.rating || "N/A"}</span>
          </div>
          <div className="stat-item">
            <span>Orders: {product.ordersQuantity || 0}</span>
          </div>
          <div className="stat-item">
            <span>Weekly Sales: {product.weeklySales || 0}</span>
          </div>
        </div>

        {product.shop && (
          <div className="shop-section">
            <h3>Shop Information</h3>
            <div className="shop-info">
              <div className="shop-header">
                <div className="shop-name-rating">
                  <Link
                    to={`/shop/${product.shop.id}`}
                    className="shop-name-link"
                  >
                    <h4>{product.shop.title}</h4>
                    {product.shop.official && (
                      <span className="official-badge">Official Store</span>
                    )}
                  </Link>
                  <div className="shop-rating">
                    <span>⭐ {product.shop.rating || "N/A"}</span>
                    <span className="rating-count">
                      ({product.shop.reviewsCount || 0} reviews)
                    </span>
                  </div>
                </div>
                <div className="shop-stats">
                  <div className="shop-stat">
                    <span className="stat-label">Products</span>
                    <span className="stat-value">
                      {product.shop.productsCount || 0}
                    </span>
                  </div>
                  <div className="shop-stat">
                    <span className="stat-label">Followers</span>
                    <span className="stat-value">
                      {product.shop.followersCount || 0}
                    </span>
                  </div>
                </div>
              </div>
              {product.shop.description && (
                <p className="shop-description">{product.shop.description}</p>
              )}
            </div>
          </div>
        )}

        <div className="product-price">
          {selectedSku
            ? selectedSku.sellPrice.toLocaleString()
            : product.minSellPrice.toLocaleString()}{" "}
          so'm
        </div>

        {product.skus && product.skus.length > 0 && (
          <div className="variants-section">
            <h3>Available Variants</h3>
            <div className="variants-grid">
              {product.skus.map((sku) => (
                <div
                  key={sku.id}
                  className={`variant-item ${
                    selectedSku?.id === sku.id ? "selected" : ""
                  }`}
                  onClick={() => handleSkuClick(sku)}
                >
                  <span className="variant-price">
                    {sku.sellPrice.toLocaleString()} so'm
                  </span>
                  {getDifferentiatingValue(sku) && (
                    <span className="variant-type">
                      {getDifferentiatingValue(sku)}
                    </span>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Display selected SKU specifications */}
        {selectedSku?.properties && specKeys.length > 0 && (
          <div className="specs-section">
            <h3>Variant Specifications</h3>
            <div className="specs-grid">
              {specKeys.map((key) => (
                <div key={key} className="spec-item">
                  <span className="spec-label">{key}</span>
                  <span className="spec-value">
                    {selectedSku.properties[key] || "-"}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Display general product characteristics */}
        {product.characteristics &&
          Object.keys(product.characteristics).length > 0 && (
            <div className="specs-section">
              <h3>Product Specifications</h3>
              <div className="specs-grid">
                {Object.entries(product.characteristics)
                  .sort(([a], [b]) => a.localeCompare(b))
                  .map(([key, value]) => (
                    <div key={key} className="spec-item">
                      <span className="spec-label">{key}</span>
                      <span className="spec-value">{value}</span>
                    </div>
                  ))}
              </div>
            </div>
          )}
      </div>

      <SimilarProducts productId={productId} />
    </div>
  );
};

export default ProductDetail;
