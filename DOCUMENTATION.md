# Product Management System - Complete Documentation

## Table of Contents

1. [Project Overview](#project-overview)
2. [Architecture](#architecture)
3. [Backend Documentation](#backend-documentation)
4. [Frontend Documentation](#frontend-documentation)
5. [API Endpoints](#api-endpoints)
6. [Database Schema](#database-schema)
7. [Installation & Setup](#installation--setup)
8. [Usage Guide](#usage-guide)
9. [File Structure](#file-structure)

## Project Overview

The Product Management System is a full-stack web application built with Node.js/Express backend and React frontend. It provides comprehensive product management capabilities including:

- **Product Scraping**: Upload JSON files and scrape products from external sources
- **Product Browsing**: View, search, and filter products by various criteria
- **Category Management**: Organize products by categories with hierarchical structure
- **Export Functionality**: Export products to Excel format
- **Shop Management**: View products by shop with detailed shop information
- **Similar Products**: Find and display similar products based on characteristics

## Architecture

### Technology Stack

**Backend:**

- **Runtime**: Node.js
- **Framework**: Express.js
- **Database**: MongoDB with Mongoose ODM
- **File Processing**: ExcelJS, csv-writer, xlsx
- **HTTP Client**: Axios
- **File Upload**: Multer
- **CORS**: Cross-origin resource sharing enabled

**Frontend:**

- **Framework**: React 18.2.0
- **Routing**: React Router DOM 6.22.3
- **Build Tool**: Create React App
- **Styling**: CSS with modern design patterns

**Development Tools:**

- **Backend**: Nodemon for development
- **Frontend**: React Scripts for development and build

## Backend Documentation

### Core Dependencies

```json
{
  "express": "^4.18.2",
  "mongoose": "^8.13.2",
  "cors": "^2.8.5",
  "axios": "^1.8.4",
  "exceljs": "^4.4.0",
  "csv-writer": "^1.6.0",
  "xlsx": "^0.18.5",
  "multer": "^1.4.5-lts.1",
  "https-proxy-agent": "^7.0.6",
  "socks-proxy-agent": "^8.0.5"
}
```

### Server Configuration

- **Port**: 4000 (configurable via environment variable)
- **CORS**: Enabled for cross-origin requests
- **JSON Parsing**: Built-in Express JSON middleware
- **Graceful Shutdown**: Handles SIGINT and SIGTERM signals

### Database Connection

The application connects to MongoDB using Mongoose with automatic connection management and error handling.

## Frontend Documentation

### Core Dependencies

```json
{
  "react": "^18.2.0",
  "react-dom": "^18.2.0",
  "react-router-dom": "^6.22.3",
  "react-scripts": "5.0.1"
}
```

### Application Structure

The frontend follows a component-based architecture with:

- **Routing**: Single-page application with React Router
- **State Management**: React hooks for local state
- **Styling**: Modular CSS files for each component
- **Responsive Design**: Mobile-first approach

## API Endpoints

### Base URL: `http://localhost:4000/api`

### Product Routes (`/api/products`)

#### 1. Get All Products

```
GET /api/products/get-products
```

**Query Parameters:**

- `page` (number): Page number for pagination (default: 1)
- `limit` (number): Items per page (default: 10)

**Response:**

```json
{
  "page": 1,
  "totalPages": 10,
  "totalItems": 100,
  "products": [...]
}
```

#### 2. Get Products by Category

```
GET /api/products/category/:categoryId
```

**Parameters:**

- `categoryId` (string): Category identifier

**Query Parameters:**

- `page` (number): Page number (default: 1)
- `limit` (number): Items per page (default: 20)
- `search` (string): Search query for product titles

**Response:**

```json
{
  "products": [...],
  "pagination": {
    "total": 100,
    "page": 1,
    "limit": 20,
    "totalPages": 5
  }
}
```

#### 3. Get Product Details

```
GET /api/products/detail/:productId
```

**Parameters:**

- `productId` (number): Product ID

**Response:**

```json
{
  "id": 123,
  "title": "Product Title",
  "description": "Product description",
  "rating": 4.5,
  "ordersQuantity": 1000,
  "weeklySales": 50,
  "shop": {...},
  "skus": [...],
  "characteristics": [...]
}
```

#### 4. Get Top Selling Products

```
GET /api/products/top-selling
```

**Query Parameters:**

- `limit` (number): Number of products to return (default: 20)

**Response:**

```json
[
  {
    "id": 123,
    "title": "Product Title",
    "minSellPrice": 100,
    "minFullPrice": 120,
    "rating": 4.5,
    "ordersQuantity": 1000,
    "weeklySales": 50,
    "shop": {...}
  }
]
```

#### 5. Get Filtered Products

```
GET /api/products/filtered/:categoryId
```

**Parameters:**

- `categoryId` (string): Category identifier

**Query Parameters:**

- `minPrice` (number): Minimum price filter
- `maxPrice` (number): Maximum price filter
- `minRating` (number): Minimum rating filter
- `officialOnly` (boolean): Filter for official shops only
- `page` (number): Page number (default: 1)
- `limit` (number): Items per page (default: 20)

#### 6. Get Distinct Categories

```
GET /api/products/product-categories
```

**Response:**

```json
[
  {
    "id": 1,
    "title": "Category Name",
    "parentList": [...]
  }
]
```

### Scraper Routes (`/api`)

#### 1. Scrape Category

```
POST /api/scrape
```

**Body:**

```json
{
  "categoryId": "string"
}
```

#### 2. Get Category Items

```
POST /api/items
```

**Body:**

```json
{
  "categoryId": "string"
}
```

#### 3. Upload JSON File

```
POST /api/upload
```

**Content-Type:** `multipart/form-data`
**Body:** JSON file upload

**Response:** Excel file download

### Export Routes (`/api/export`)

#### 1. Export Products by Category

```
GET /api/export/export-products/:category
```

**Parameters:**

- `category` (string): Category to export

**Response:** Excel file download with product data

## Database Schema

### Product Schema

```javascript
const productSchema = new mongoose.Schema({
  id: { type: Number, required: true, unique: true },
  title: { type: String, required: true },
  description: { type: String, required: true },
  shortDescription: { type: String, required: true },
  rating: { type: Number, required: true },
  ordersQuantity: { type: Number, required: true },
  weeklySales: { type: Number, required: true },
  minSellPrice: { type: Number, required: true },
  minFullPrice: { type: Number, required: true },
  category: { type: categorySchema, required: true },
  shop: { type: shopSchema, required: true },
  skus: [skuSchema],
  characteristics: [characteristicSchema],
  actions: [actionSchema],
  images: [imageSchema],
});
```

### Key Sub-schemas:

#### SKU Schema

```javascript
{
  id: { type: Number, required: true, unique: true },
  availableAmount: { type: Number, required: true, min: 0 },
  skuTitle: { type: String, required: true },
  sellPrice: { type: Number, required: true, min: 0 },
  fullPrice: { type: Number, required: true, min: 0 },
  discount: discountSchema,
  properties: [propertySchema],
  characteristicValues: [characteristicValueSchema]
}
```

#### Shop Schema

```javascript
{
  id: { type: Number, required: true },
  title: { type: String, required: true },
  rating: { type: Number, required: true },
  official: { type: Boolean, required: true },
  location: { type: String, required: true }
}
```

## Installation & Setup

### Prerequisites

- Node.js (v14 or higher)
- MongoDB (local or cloud instance)
- npm or yarn package manager

### Backend Setup

1. **Navigate to backend directory:**

   ```bash
   cd backend
   ```

2. **Install dependencies:**

   ```bash
   npm install
   ```

3. **Configure MongoDB connection:**
   Update the connection string in `src/config/connectDB.js`

4. **Start the server:**

   ```bash
   # Development mode
   npm run dev

   # Production mode
   npm start
   ```

### Frontend Setup

1. **Navigate to frontend directory:**

   ```bash
   cd frontend
   ```

2. **Install dependencies:**

   ```bash
   npm install
   ```

3. **Start the development server:**
   ```bash
   npm start
   ```

## Usage Guide

### 1. Product Scraping

1. Navigate to "Scrape Products" in the navigation
2. Upload a JSON file containing product data
3. The system will process the file and return an Excel export
4. Alternatively, use the category ID input to scrape specific categories

### 2. Product Browsing

1. Navigate to "Browse Products" to view all products
2. Use the category dropdown to filter by specific categories
3. Use the search functionality to find specific products
4. Click on any product to view detailed information

### 3. Product Details

1. Click on any product card to view detailed information
2. View product specifications, SKU variants, and shop information
3. Use the "Show More/Less" button to expand/collapse long descriptions
4. Browse similar products at the bottom of the page

### 4. Export Functionality

1. Navigate to "Export Products" in the navigation
2. Select a category from the dropdown
3. Click "Export to Excel" to download the product data
4. The Excel file will contain all products in the selected category

### 5. Shop Management

1. Click on shop information in product details
2. View all products from the specific shop
3. Filter and sort shop products as needed

## File Structure

```
project-root/
├── backend/
│   ├── src/
│   │   ├── routes/
│   │   │   ├── index.js
│   │   │   ├── productRoutes.js
│   │   │   ├── scraperRoutes.js
│   │   │   └── exportRoutes.js
│   │   ├── models/
│   │   ├── controllers/
│   │   ├── services/
│   │   ├── config/
│   │   └── utils/
│   ├── product.model.js
│   ├── index.js
│   └── package.json
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   │   ├── App.js
│   │   │   ├── App.css
│   │   │   ├── ProductsList.js
│   │   │   ├── ProductDetail.js
│   │   │   ├── CategoryDropdown.js
│   │   │   ├── ExportPage.js
│   │   │   ├── FileUpload.js
│   │   │   ├── TopSellingProducts.js
│   │   │   ├── ShopProducts.js
│   │   │   └── SimilarProducts.js
│   │   └── index.js
│   └── package.json
├── categories.json
├── category_mapping.json
└── DOCUMENTATION.md
```

## Key Features

### Backend Features

- **RESTful API**: Complete REST API with proper HTTP methods
- **Pagination**: Built-in pagination for all list endpoints
- **Search & Filtering**: Advanced search and filtering capabilities
- **File Processing**: JSON to Excel conversion
- **Error Handling**: Comprehensive error handling and logging
- **Database Optimization**: Efficient queries with proper indexing

### Frontend Features

- **Responsive Design**: Mobile-first responsive layout
- **Modern UI**: Clean and intuitive user interface
- **Real-time Search**: Instant search functionality
- **Category Navigation**: Hierarchical category browsing
- **Product Comparison**: Side-by-side product comparison
- **Export Integration**: Seamless Excel export functionality

### Performance Optimizations

- **Lazy Loading**: Components load on demand
- **Pagination**: Reduces initial load time
- **Caching**: Browser caching for static assets
- **Optimized Queries**: Database queries optimized for performance
- **File Size Limits**: Proper file upload size restrictions

## Error Handling

### Backend Error Handling

- **Validation Errors**: Input validation with detailed error messages
- **Database Errors**: MongoDB connection and query error handling
- **File Processing Errors**: JSON parsing and Excel generation error handling
- **HTTP Status Codes**: Proper HTTP status codes for different error types

### Frontend Error Handling

- **Network Errors**: API call error handling with user feedback
- **Validation Errors**: Form validation with real-time feedback
- **Loading States**: Loading indicators for better UX
- **Error Boundaries**: React error boundaries for component errors

## Security Considerations

- **CORS Configuration**: Proper CORS setup for cross-origin requests
- **Input Validation**: Server-side validation for all inputs
- **File Upload Security**: File type and size validation
- **Error Information**: Limited error information exposure
- **Database Security**: MongoDB connection security

## Deployment

### Backend Deployment

1. Set environment variables for production
2. Configure MongoDB connection for production
3. Use PM2 or similar process manager
4. Set up reverse proxy (nginx)

### Frontend Deployment

1. Build the application: `npm run build`
2. Serve static files from a web server
3. Configure routing for SPA
4. Set up CDN for static assets

## Maintenance

### Regular Tasks

- **Database Backups**: Regular MongoDB backups
- **Log Monitoring**: Monitor application logs
- **Performance Monitoring**: Track API response times
- **Security Updates**: Keep dependencies updated
- **Data Cleanup**: Regular cleanup of temporary files

### Troubleshooting

- **Connection Issues**: Check MongoDB connection
- **File Upload Issues**: Verify file size and format
- **Performance Issues**: Monitor database queries
- **Export Issues**: Check Excel generation process

This documentation provides a comprehensive overview of the Product Management System. For specific implementation details, refer to the individual component files and API documentation.
