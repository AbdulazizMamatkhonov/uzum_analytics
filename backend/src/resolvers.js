// Mock data for demonstration
const categories = [
  {
    id: "1",
    name: "Electronics",
    description: "Electronic devices and accessories",
    products: [
      {
        id: "1",
        name: "Laptop",
        price: 999.99,
        description: "High-performance laptop",
      },
      {
        id: "2",
        name: "Smartphone",
        price: 699.99,
        description: "Latest smartphone model",
      },
    ],
  },
  {
    id: "2",
    name: "Clothing",
    description: "Fashion and apparel",
    products: [
      { id: "3", name: "T-Shirt", price: 19.99, description: "Cotton t-shirt" },
      {
        id: "4",
        name: "Jeans",
        price: 49.99,
        description: "Classic blue jeans",
      },
    ],
  },
];

const resolvers = {
  Query: {
    getCategory: (_, { id }) => {
      return categories.find((category) => category.id === id);
    },
    getAllCategories: () => {
      return categories;
    },
  },
  Mutation: {
    createCategory: (_, { name, description }) => {
      const newCategory = {
        id: String(categories.length + 1),
        name,
        description,
        products: [],
      };
      categories.push(newCategory);
      return newCategory;
    },
    updateCategory: (_, { id, name, description }) => {
      const categoryIndex = categories.findIndex(
        (category) => category.id === id
      );
      if (categoryIndex === -1) {
        throw new Error("Category not found");
      }
      const updatedCategory = {
        ...categories[categoryIndex],
        name: name || categories[categoryIndex].name,
        description: description || categories[categoryIndex].description,
      };
      categories[categoryIndex] = updatedCategory;
      return updatedCategory;
    },
  },
};

module.exports = resolvers;
