import React, { useState } from "react";
import {
  BrowserRouter,
  Routes,
  Route,
  Link,
  useNavigate,
} from "react-router-dom";
import "./App.css";
import FileUpload from "./components/FileUpload";
import ProductsList from "./components/ProductsList";
import ProductDetail from "./components/ProductDetail";
import CategoryDropdown from "./components/CategoryDropdown";
import TopSellingProducts from "./components/TopSellingProducts";
import ShopProducts from "./components/ShopProducts";
import ExportPage from "./components/ExportPage";

function ScrapePage() {
  const navigate = useNavigate();
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);

  const handleCategorySubmit = async (e) => {
    e.preventDefault();
    const categoryId = e.target.categoryId.value;
    setLoading(true);
    setError(null);

    try {
      const response = await fetch("http://localhost:4000/api/items", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ categoryId }),
      });

      if (!response.ok) {
        throw new Error("Failed to fetch category items");
      }

      await response.json();
      navigate(`/products/category/${categoryId}`);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleSalesSubmit = async (e) => {
    e.preventDefault();
    const minSales = e.target.minSales.value;
    setLoading(true);
    setError(null);

    try {
      const response = await fetch(
        `http://localhost:4000/api/products/sales/${minSales}`,
        {
          method: "GET",
          headers: {
            "Content-Type": "application/json",
          },
        }
      );

      if (!response.ok) {
        throw new Error("Failed to fetch products by sales");
      }

      await response.json();
      navigate(`/products/sales/${minSales}`);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="scrape-content">
      <section className="upload-section">
        <h2>Upload JSON File</h2>
        <FileUpload />
      </section>
      <section className="fetch-section">
        <h2>Fetch Products</h2>
        {error && <div className="error-message">{error}</div>}
        <div className="fetch-forms">
          <div className="fetch-form">
            <h3>Fetch by Category</h3>
            <form onSubmit={handleCategorySubmit}>
              <input
                type="text"
                name="categoryId"
                placeholder="Enter category ID"
                required
                disabled={loading}
              />
              <button type="submit" disabled={loading}>
                {loading ? "Fetching..." : "Fetch"}
              </button>
            </form>
          </div>
          <div className="fetch-form">
            <h3>Fetch by Weekly Sales</h3>
            <form onSubmit={handleSalesSubmit}>
              <input
                type="number"
                name="minSales"
                placeholder="Minimum weekly sales"
                min="0"
                required
                disabled={loading}
              />
              <button type="submit" disabled={loading}>
                {loading ? "Fetching..." : "Fetch"}
              </button>
            </form>
          </div>
        </div>
      </section>
    </div>
  );
}

function App() {
  return (
    <BrowserRouter>
      <div className="App">
        <header className="App-header">
          <h1>Product Management System</h1>
          <nav className="main-nav">
            <Link to="/" className="nav-link">
              Home
            </Link>
            <Link to="/scrape" className="nav-link">
              Scrape Products
            </Link>
            <Link to="/products" className="nav-link">
              Browse Products
            </Link>
            <Link to="/export" className="nav-link">
              Export Products
            </Link>
          </nav>
        </header>
        <main>
          <Routes>
            <Route
              path="/"
              element={
                <div className="home-content">
                  <h2>Welcome to Product Management System</h2>
                  <p>
                    Use the navigation menu above to access different features:
                  </p>
                  <ul className="feature-list">
                    <li>
                      Scrape Products - Upload JSON files and fetch products by
                      category or sales
                    </li>
                    <li>
                      Browse Products - View and search through available
                      products
                    </li>
                  </ul>
                </div>
              }
            />
            <Route path="/scrape" element={<ScrapePage />} />
            <Route
              path="/products"
              element={
                <div className="products-page">
                  <CategoryDropdown />
                  <TopSellingProducts />
                </div>
              }
            />
            <Route
              path="/products/category/:categoryId"
              element={
                <div className="products-page">
                  <CategoryDropdown />
                  <ProductsList />
                </div>
              }
            />
            <Route
              path="/products/sales/:minSales"
              element={
                <div className="products-page">
                  <CategoryDropdown />
                  <ProductsList />
                </div>
              }
            />
            <Route path="/products/:productId" element={<ProductDetail />} />
            <Route path="/shop/:shopId" element={<ShopProducts />} />
            <Route path="/export" element={<ExportPage />} />
          </Routes>
        </main>
      </div>
    </BrowserRouter>
  );
}

export default App;
