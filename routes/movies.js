const express = require('express');
const fs = require('fs');
const path = require('path');
const { v4: uuidv4 } = require('uuid');
const authenticate = require('../middlewares/auth');

const router = express.Router();
const DATA_PATH = path.join(__dirname, '../data/movies.json');

// Helper to read/write data
function readData() {
    try {
        return JSON.parse(fs.readFileSync(DATA_PATH));
    } catch (err) {
        console.error("Error reading movies.json:", err);
        return [];
    }
}

function writeData(data) {
    fs.writeFileSync(DATA_PATH, JSON.stringify(data, null, 2));
}

// POST /api/movies - Add review
router.post('/', authenticate, (req, res) => {
    const { title, director, rating, reviewText, tags = [] } = req.body;

    if (!title || !director || rating === undefined) 
        return res.status(400).json({ error: "Missing required fields" });

    if (rating < 0 || rating > 10) 
        return res.status(400).json({ error: "Rating must be 0-10" });

    const data = readData();
    if (data.find(r => r.title === title && r.userId === req.user.id)) 
        return res.status(409).json({ error: "Duplicate review by same user" });

    const newReview = {
        id: uuidv4(),
        title,
        director,
        rating,
        reviewText,
        tags,
        userId: req.user.id,
        date: new Date().toISOString()
    };

    data.push(newReview);
    writeData(data);
    res.json(newReview);
});

// GET /api/movies - Get all reviews with optional filtering
router.get('/', (req, res) => {
    let data = readData();
    const { director, rating, tag, sort = 'date', order = 'desc' } = req.query;

    if (director) data = data.filter(r => r.director === director);
    if (rating) data = data.filter(r => r.rating == rating);
    if (tag) data = data.filter(r => r.tags.includes(tag));

    data.sort((a, b) => {
        if (sort === 'rating') {
            return order === 'asc' ? a.rating - b.rating : b.rating - a.rating;
        } else {
            return order === 'asc' ? new Date(a[sort]) - new Date(b[sort]) : new Date(b[sort]) - new Date(a[sort]);
        }
    });

    res.json(data);
});

// PUT /api/movies/:id - Update review
router.put('/:id', authenticate, (req, res) => {
    const { id } = req.params;
    const { title, director, rating, reviewText, tags } = req.body;

    const data = readData();
    const review = data.find(r => r.id === id);

    if (!review) return res.status(404).json({ error: "Review not found" });
    if (review.userId !== req.user.id) return res.status(403).json({ error: "Unauthorized" });

    if (title) review.title = title;
    if (director) review.director = director;
    if (rating !== undefined) review.rating = rating;
    if (reviewText) review.reviewText = reviewText;
    if (tags && Array.isArray(tags)) review.tags = tags;

    writeData(data);
    res.json(review);
});

// DELETE /api/movies/:id - Delete review
router.delete('/:id', authenticate, (req, res) => {
    const { id } = req.params;
    let data = readData();
    const review = data.find(r => r.id === id);

    if (!review) return res.status(404).json({ error: "Review not found" });
    if (review.userId !== req.user.id && !req.user.isAdmin) 
        return res.status(403).json({ error: "Unauthorized" });

    data = data.filter(r => r.id !== id);
    writeData(data);
    res.json({ message: "Review deleted successfully" });
});

module.exports = router;
