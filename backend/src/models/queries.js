// Search query with more fields to verify products
const SEARCH_QUERY = {
  operationName: "getMakeSearch",
  variables: {
    queryInput: {
      text: "noutbuk",
      showAdultContent: "NONE",
      filters: [],
      sort: "BY_RELEVANCE_DESC",
      pagination: {
        offset: 0,
        limit: 20,
      },
      correctQuery: true,
      getFastCategories: true,
      fastCategoriesLimit: 11,
      fastCategoriesLevelOffset: 2,
      getPromotionItems: true,
      getFastFacets: false,
      fastFacetsLimit: 0,
    },
  },
  query: `query getMakeSearch($queryInput: MakeSearchQueryInput!) {
    makeSearch(query: $queryInput) {
      items {
        catalogCard {
          id
          title
          minSellPrice
          rating
        }
      }
      total
    }
  }`,
};

// Product query exactly as used in Postman
const PRODUCT_QUERY = {
  operationName: "ProductPage",
  variables: {
    productId: null,
  },
  query: `query ProductPage($productId: Int!) {
    productPage(id: $productId) {
      product {
        id
        title
        description
        shortDescription
        rating
        ordersQuantity
        feedbackQuantity
        minFullPrice
        minSellPrice
        favorite
        attributes

        category {
          id
          title
          parentList {
            id
            title
          }
        }

        characteristics {
          id
          title
          type
          values {
            id
            title
            value
          }
        }

        skuList {
          id
          availableAmount
          skuTitle
          sellPrice
          fullPrice
          discount {
            discountPrice
            discountAmount
            priceText
          }
          properties {
            description
            filter {
              description
              id
              measurementUnit
              title
              type
            }
            id
            name
          }
          characteristicValues {
            id
            title
            value
            characteristic {
              id
              title
              type
            }
          }
        }

        shop {
          id
          title
          shortTitle
          url
          rating
          ordersQuantity
          feedbackQuantity
          official
          seller {
            accountId
            legalRecords {
              name
              value
            }
          }
        }
      }

      originality {
        isOriginal
      }

      actions {
        location
        type
        ... on MotivationAction {
          location
          text
          type
        }
      }
    }
  }`,
};
const MAKE_SEARCH_QUERY = {
  operationName: "getMakeSearch",
  variables: {
    queryInput: {
      categoryId: null,
      showAdultContent: "TRUE",
      filters: [],
      sort: "BY_RELEVANCE_DESC",
      pagination: {
        offset: 0,
        limit: 100,
      },
      correctQuery: false,
      getFastCategories: true,
      fastCategoriesLimit: 11,
      fastCategoriesLevelOffset: 2,
      getPromotionItems: true,
      getFastFacets: false,
      fastFacetsLimit: 0,
    },
  },
  query: `query getMakeSearch($queryInput: MakeSearchQueryInput!) {
    makeSearch(query: $queryInput) {
      items {
        catalogCard {
          productId
        }
        
      }
      
    }
  }`,
};
const MAKE_SEARCH_QUERY_TEXT = {
  operationName: "getMakeSearch",
  variables: {
    queryInput: {
      text: null,
      showAdultContent: "TRUE",
      filters: [],
      sort: "BY_RELEVANCE_DESC",
      pagination: {
        offset: 0,
        limit: 100,
      },
      correctQuery: false,
      getFastCategories: true,
      fastCategoriesLimit: 11,
      fastCategoriesLevelOffset: 2,
      getPromotionItems: true,
      getFastFacets: false,
      fastFacetsLimit: 0,
    },
  },
  query: `
    query getMakeSearch($queryInput: MakeSearchQueryInput!) {
      makeSearch(query: $queryInput) {
        items {
          catalogCard {
            productId
          }
        }
      }
    }
  `,
};

module.exports = {
  SEARCH_QUERY,
  PRODUCT_QUERY,
  MAKE_SEARCH_QUERY,
  MAKE_SEARCH_QUERY_TEXT,
};
