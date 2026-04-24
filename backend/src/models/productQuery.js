// Modified product query that handles nullable fields properly
const PRODUCT_QUERY = `
  query ProductPage($productId: Int!) {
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
  }
`;

module.exports = PRODUCT_QUERY;
