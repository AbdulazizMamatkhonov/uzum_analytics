const mongoose = require("mongoose");

// ... existing schemas ...

const characteristicValueSchema = new mongoose.Schema({
  id: {
    type: Number,
    required: true,
  },
  title: {
    type: String,
    required: true,
  },
  value: {
    type: String,
    required: true,
  },
  characteristic: {
    id: {
      type: Number,
      required: true,
    },
    title: {
      type: String,
      required: true,
    },
    type: {
      type: String,
      required: true,
      enum: ["IMAGE", "TEXT", "NUMBER"],
    },
  },
});

const propertySchema = new mongoose.Schema({
  description: String,
  filter: {
    description: String,
    id: {
      type: Number,
      required: true,
    },
    measurementUnit: String,
    title: {
      type: String,
      required: true,
    },
    type: {
      type: String,
      required: true,
      enum: ["MULTIPLE_CHOICE", "SINGLE_CHOICE", "RANGE"],
    },
  },
  id: {
    type: Number,
    required: true,
  },
  name: {
    type: String,
    required: true,
  },
});

const discountSchema = new mongoose.Schema({
  discountPrice: {
    type: Number,
    min: 0,
  },
  discountAmount: {
    type: Number,
    min: 0,
  },
  priceText: String,
});

const skuSchema = new mongoose.Schema({
  id: {
    type: Number,
    required: true,
    unique: true,
  },
  availableAmount: {
    type: Number,
    required: true,
    min: 0,
  },
  skuTitle: {
    type: String,
    required: true,
  },
  sellPrice: {
    type: Number,
    required: true,
    min: 0,
  },
  fullPrice: {
    type: Number,
    required: true,
    min: 0,
  },
  discount: discountSchema,
  properties: [propertySchema],
  characteristicValues: [characteristicValueSchema],
});

const parentCategorySchema = new mongoose.Schema({
  id: {
    type: Number,
    required: true,
  },
  title: {
    type: String,
    required: true,
  },
});

const categorySchema = new mongoose.Schema({
  id: {
    type: Number,
    required: true,
  },
  title: {
    type: String,
    required: true,
  },
  parentList: [parentCategorySchema],
});

const characteristicSchema = new mongoose.Schema({
  id: {
    type: Number,
    required: true,
  },
  title: {
    type: String,
    required: true,
  },
  type: {
    type: String,
    required: true,
    enum: ["IMAGE", "TEXT", "NUMBER"],
  },
  values: [
    {
      id: {
        type: Number,
        required: true,
      },
      title: {
        type: String,
        required: true,
      },
      value: {
        type: String,
        required: true,
      },
    },
  ],
});

const actionSchema = new mongoose.Schema({
  location: {
    type: String,
    required: true,
  },
  type: {
    type: String,
    required: true,
  },
  text: {
    type: String,
    required: true,
  },
});

const productSchema = new mongoose.Schema({
  id: {
    type: Number,
    required: true,
    unique: true,
  },
  title: {
    type: String,
    required: true,
  },
  description: {
    type: String,
    required: true,
  },
  shortDescription: {
    type: String,
    required: true,
  },
  rating: {
    type: Number,
    required: true,
  },
  ordersQuantity: {
    type: Number,
    required: true,
  },
  feedbackQuantity: {
    type: Number,
    required: true,
  },
  minFullPrice: {
    type: Number,
    required: true,
  },
  minSellPrice: {
    type: Number,
    required: true,
  },
  favorite: {
    type: Boolean,
    default: false,
  },
  attributes: {
    type: [String],
    default: [],
  },
  category: {
    id: {
      type: Number,
      required: true,
    },
    title: {
      type: String,
      required: true,
    },
    parentList: [
      {
        id: {
          type: Number,
          required: true,
        },
        title: {
          type: String,
          required: true,
        },
      },
    ],
  },
  characteristics: [
    {
      id: {
        type: Number,
        required: true,
      },
      title: {
        type: String,
        required: true,
      },
      type: {
        type: String,
        required: true,
      },
      values: [
        {
          id: {
            type: Number,
            required: true,
          },
          title: {
            type: String,
            required: true,
          },
          value: {
            type: String,
            required: true,
          },
        },
      ],
    },
  ],
  skuList: [
    {
      id: {
        type: Number,
        required: true,
      },
      availableAmount: {
        type: Number,
        required: true,
      },
      skuTitle: {
        type: String,
        required: true,
      },
      sellPrice: {
        type: Number,
        required: true,
      },
      fullPrice: {
        type: Number,
        required: true,
      },
      discount: {
        discountPrice: {
          type: Number,
          default: null,
        },
        discountAmount: {
          type: Number,
          default: null,
        },
        priceText: {
          type: String,
          default: null,
        },
      },
      properties: [
        {
          description: {
            type: String,
            default: null,
          },
          filter: {
            description: {
              type: String,
              default: null,
            },
            id: {
              type: Number,
              required: true,
            },
            measurementUnit: {
              type: String,
              default: null,
            },
            title: {
              type: String,
              required: true,
            },
            type: {
              type: String,
              required: true,
            },
          },
          id: {
            type: Number,
            required: true,
          },
          name: {
            type: String,
            required: true,
          },
        },
      ],
      characteristicValues: [
        {
          id: {
            type: Number,
            required: true,
          },
          title: {
            type: String,
            required: true,
          },
          value: {
            type: String,
            required: true,
          },
          characteristic: {
            id: {
              type: Number,
              required: true,
            },
            title: {
              type: String,
              required: true,
            },
            type: {
              type: String,
              required: true,
            },
          },
        },
      ],
    },
  ],
  shop: {
    id: {
      type: Number,
      required: true,
    },
    title: {
      type: String,
      required: true,
    },
    shortTitle: {
      type: String,
      default: "",
    },
    url: {
      type: String,
      required: true,
    },
    rating: {
      type: Number,
      required: true,
    },
    ordersQuantity: {
      type: Number,
      required: true,
    },
    feedbackQuantity: {
      type: Number,
      required: true,
    },
    official: {
      type: Boolean,
      required: true,
    },
    seller: {
      accountId: {
        type: Number,
        required: true,
      },
      legalRecords: [
        {
          name: {
            type: String,
            default: null,
          },
          value: {
            type: String,
            required: true,
          },
        },
      ],
    },
  },
  originality: {
    type: Boolean,
    required: true,
  },
  soldThisWeek: {
    type: Number,
    default: 0,
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
  updatedAt: {
    type: Date,
    default: Date.now,
  },
});

// Create indexes for frequently queried fields
productSchema.index({ title: "text" });
productSchema.index({ "category.id": 1 });
productSchema.index({ minSellPrice: 1 });
productSchema.index({ rating: -1 });
productSchema.index({ ordersQuantity: -1 });

// Add a pre-save middleware to update the minFullPrice and minSellPrice
productSchema.pre("save", function (next) {
  if (this.skuList && this.skuList.length > 0) {
    this.minFullPrice = Math.min(...this.skuList.map((sku) => sku.fullPrice));
    this.minSellPrice = Math.min(...this.skuList.map((sku) => sku.sellPrice));
  }
  this.updatedAt = new Date();
  next();
});

const Product = mongoose.model("Product", productSchema);

module.exports = Product;
