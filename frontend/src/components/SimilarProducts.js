import React, { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import "./SimilarProducts.css";

const SimilarProducts = ({ productId }) => {
  const [similarProducts, setSimilarProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [referenceProduct, setReferenceProduct] = useState(null);

  useEffect(() => {
    const fetchProducts = async () => {
      try {
        setLoading(true);
        // Fetch reference product
        const refResponse = await fetch(
          `http://localhost:4000/api/products/detail/${productId}`
        );
        if (!refResponse.ok) {
          throw new Error("Failed to fetch reference product");
        }
        const refData = await refResponse.json();
        setReferenceProduct(refData);

        // Fetch similar products
        const response = await fetch(
          `http://localhost:4000/api/products/similar?productId=${productId}&limit=5`
        );
        if (!response.ok) {
          throw new Error("Failed to fetch similar products");
        }
        const data = await response.json();
        setSimilarProducts(data);
        // Set the first product as selected by default
        if (data.length > 0) {
          setSelectedProduct(data[0]);
        }
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };

    fetchProducts();
  }, [productId]);

  const generateSimilarityReview = (product) => {
    if (!product || !product.matchedProperties || !referenceProduct)
      return null;

    const review = [];

    // Add price comparison
    if (product.minSellPrice && referenceProduct.minSellPrice) {
      const priceDiff = product.minSellPrice - referenceProduct.minSellPrice;
      if (priceDiff !== 0) {
        if (Math.abs(priceDiff) > 1000) {
          review.push(
            `This product is ${Math.abs(priceDiff).toLocaleString()} so'm ${
              priceDiff > 0 ? "more expensive" : "cheaper"
            } (${product.minSellPrice.toLocaleString()} vs ${referenceProduct.minSellPrice.toLocaleString()}).`
          );
        }
      } else {
        review.push("This product is the same price.");
      }
    }

    // Add matched properties
    if (Object.keys(product.matchedProperties).length > 0) {
      const matchedProps = Object.entries(product.matchedProperties)
        .map(([key, value]) => `${key}: ${value}`)
        .join(", ");
      review.push(`Matching specifications: ${matchedProps}.`);
    }

    // Add rating comparison if available
    if (product.rating) {
      review.push(
        `This product has a rating of ${product.rating}${
          product.reviewsCount
            ? ` based on ${product.reviewsCount} reviews`
            : ""
        }.`
      );
    }

    // Add sales information with weekly sales comparison
    const salesInfo = [];
    if (product.weeklySales !== undefined) {
      const weeklySalesDiff =
        product.weeklySales - (referenceProduct.weeklySales || 0);
      if (weeklySalesDiff !== 0) {
        salesInfo.push(
          `${Math.abs(weeklySalesDiff)} ${
            weeklySalesDiff > 0 ? "more" : "fewer"
          } weekly sales`
        );
      }
      salesInfo.push(`${product.weeklySales} sold this week`);
    }
    if (product.ordersQuantity) {
      salesInfo.push(`${product.ordersQuantity} total orders`);
    }
    if (salesInfo.length > 0) {
      review.push(`Performance metrics: ${salesInfo.join(", ")}.`);
    }

    return review.join(" ");
  };

  if (loading) {
    return (
      <div className="similar-products-loading">
        Loading similar products...
      </div>
    );
  }

  if (error) {
    return <div className="similar-products-error">{error}</div>;
  }

  if (!similarProducts || similarProducts.length === 0) {
    return <div className="no-similar-products">No similar products found</div>;
  }

  return (
    <div className="similar-products-section">
      <h2>Similar Products</h2>
      <div className="similar-products-grid">
        {similarProducts.map((product) => (
          <div
            key={product.id}
            className={`similar-product-card ${
              selectedProduct?.id === product.id ? "selected" : ""
            }`}
            onClick={() => setSelectedProduct(product)}
          >
            <div className="similar-product-header">
              <h3>{product.title}</h3>
              <div className="similar-product-stats">
                <span className="similar-product-price">
                  {product.minSellPrice.toLocaleString()} so'm
                </span>
                {product.weeklySales !== undefined && (
                  <span className="similar-product-sales">
                    {product.weeklySales} sold this week
                  </span>
                )}
              </div>
            </div>
            {selectedProduct?.id === product.id && (
              <div className="similarity-review">
                {generateSimilarityReview(product)}
              </div>
            )}
            <Link to={`/products/${product.id}`} className="view-product-link">
              View Details
            </Link>
          </div>
        ))}
      </div>
    </div>
  );
};

export default SimilarProducts;
