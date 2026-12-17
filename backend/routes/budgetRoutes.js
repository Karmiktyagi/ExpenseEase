const express = require("express");
const mongoose = require("mongoose");
const Budget = require("../models/Budget");

const router = express.Router();

// GET all budgets for logged-in user
router.get("/", async (req, res) => {
    try {
        const budgets = await Budget.find({
            userId: req.userId
        }).sort({ year: -1, month: -1 });

        res.json(budgets);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
});

// ADD or UPDATE budget
router.post("/", async (req, res) => {
    try {
        const { category, amount, month, year } = req.body;

        if (!category || !amount || Number(amount) <= 0) {
            return res.status(400).json({
                message: "Enter a valid category and amount"
            });
        }

        const budget = await Budget.findOneAndUpdate(
            {
                userId: req.userId,
                category,
                month,
                year
            },
            {
                $set: {
                    amount: Number(amount)
                }
            },
            {
                new: true,
                upsert: true,
                runValidators: true
            }
        );

        res.status(200).json(budget);
    } catch (error) {
        res.status(400).json({ message: error.message });
    }
});

// DELETE budget
router.delete("/:id", async (req, res) => {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            return res.status(400).json({
                message: "Invalid budget ID"
            });
        }

        const budget = await Budget.findOneAndDelete({
            _id: req.params.id,
            userId: req.userId
        });

        if (!budget) {
            return res.status(404).json({
                message: "Budget not found"
            });
        }

        res.json({ message: "Budget deleted successfully" });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
});

module.exports = router;