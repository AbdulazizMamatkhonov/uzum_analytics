const { gql } = require("apollo-server-express");

const typeDefs = gql`
  type Category {
    id: ID!
    name: String!
    description: String
    products: [Product]
  }

  type Product {
    id: ID!
    name: String!
    price: Float
    description: String
  }

  type Query {
    getCategory(id: ID!): Category
    getAllCategories: [Category]
  }

  type Mutation {
    createCategory(name: String!, description: String): Category
    updateCategory(id: ID!, name: String, description: String): Category
  }
`;

module.exports = typeDefs;
