const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const jwt = require("jsonwebtoken");
require("dotenv").config();

const app = express();

// Import Routes and Models
const authRoutes = require("./routes/authRoutes");
const budgetRoutes = require("./routes/budgetRoutes");
const User = require("./models/User");
const Budget = require("./models/Budget");

// Middleware
app.use(cors());
app.use(express.json());

// Authentication Routes
app.use("/api/auth", authRoutes);


// ===============================
// AUTHENTICATION MIDDLEWARE
// ===============================

const authenticateToken = (req, res, next) => {
    const authHeader = req.headers["authorization"];
    const token = authHeader && authHeader.split(" ")[1];

    if (!token) {
        return res.status(401).json({
            message: "Access denied. Please login first."
        });
    }

    jwt.verify(token, process.env.JWT_SECRET, (err, decoded) => {
        if (err) {
            return res.status(403).json({
                message: "Invalid or expired token"
            });
        }

        req.userId = decoded.userId;
        next();
    });
};


// ===============================
// MONGODB CONNECTION
// ===============================

mongoose.connect(process.env.MONGO_URI)
    .then(() => {
        console.log("MongoDB Connected Successfully");

        const PORT = process.env.PORT || 5000;

        app.listen(PORT, () => {
            console.log(`Server running on port ${PORT}`);
        });
    })
    .catch((err) => {
        console.log("MongoDB Connection Error:", err);
    });


// ===============================
// TRANSACTION SCHEMA
// ===============================

const transactionSchema = new mongoose.Schema({
    userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true
    },

    title: {
        type: String,
        required: true,
        trim: true
    },

    amount: {
        type: Number,
        required: true,
        min: 0.01
    },

    category: {
        type: String,
        required: true
    },

    type: {
        type: String,
        enum: ["income", "expense"],
        required: true
    },

    date: {
        type: String,
        required: true
    }
});

const Transaction = mongoose.model("Transaction", transactionSchema);


// ===============================
// HOME ROUTE
// ===============================

app.get("/", (req, res) => {
    res.send("ExpenseEase Backend is Running!");
});


// ===============================
// TRANSACTION ROUTES
// ===============================

// GET logged-in user's transactions
app.get("/api/transactions", authenticateToken, async (req, res) => {
    try {
        const transactions = await Transaction.find({
            userId: req.userId
        }).sort({ _id: -1 });

        res.json(transactions);

    } catch (error) {
        res.status(500).json({
            message: error.message
        });
    }
});


// ADD transaction
app.post("/api/transactions", authenticateToken, async (req, res) => {
    try {
        const { title, amount, category, type, date } = req.body;

        const transaction = new Transaction({
            userId: req.userId,
            title,
            amount,
            category,
            type,
            date
        });

        const savedTransaction = await transaction.save();

        res.status(201).json(savedTransaction);

    } catch (error) {
        res.status(400).json({
            message: error.message
        });
    }
});


// DELETE logged-in user's transaction
app.delete("/api/transactions/:id", authenticateToken, async (req, res) => {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            return res.status(400).json({
                message: "Invalid transaction ID"
            });
        }

        const deletedTransaction = await Transaction.findOneAndDelete({
            _id: req.params.id,
            userId: req.userId
        });

        if (!deletedTransaction) {
            return res.status(404).json({
                message: "Transaction not found"
            });
        }

        res.json({
            message: "Transaction deleted successfully"
        });

    } catch (error) {
        res.status(500).json({
            message: error.message
        });
    }
});


// ===============================
// BUDGET ROUTES
// ===============================

// All budget routes require authentication
app.use("/api/budgets", authenticateToken, budgetRoutes);


// ===============================
// USER PROFILE ROUTE
// ===============================

app.get("/api/profile", authenticateToken, async (req, res) => {
    try {
        const user = await User.findById(req.userId).select("-password");

        if (!user) {
            return res.status(404).json({
                message: "User not found"
            });
        }

        res.json(user);

    } catch (error) {
        res.status(500).json({
            message: error.message
        });
    }
});