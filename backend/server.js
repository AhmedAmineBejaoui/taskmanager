const express = require('express');
const cors = require('cors');
const app = express();
const port = 5000;

app.use(cors());
app.use(express.json());

let tasks = []; // Simple array to store tasks in-memory
let nextTaskId = 1;

function getTaskId(value) {
    const id = Number(value);
    return Number.isSafeInteger(id) && id > 0 ? id : null;
}

function validateTaskPayload(body, { partial = false } = {}) {
    if (!body || Array.isArray(body)) {
        return ['Request body must be an object'];
    }

    const fields = ['title', 'description', 'status'];
    const suppliedFields = fields.filter(field => Object.prototype.hasOwnProperty.call(body, field));

    if (partial && suppliedFields.length === 0) {
        return ['Provide at least one task field to update'];
    }

    const errors = [];
    if ((!partial || suppliedFields.includes('title')) &&
        (typeof body.title !== 'string' || body.title.trim() === '')) {
        errors.push('Title must be a non-empty string');
    }

    for (const field of suppliedFields.filter(field => field !== 'title')) {
        if (typeof body[field] !== 'string') {
            errors.push(`${field} must be a string`);
        }
    }

    return errors;
}

// GET /tasks - Retrieve all tasks
app.get('/tasks', (req, res) => {
    res.json(tasks);
});

// POST /tasks - Add a new task
app.post('/tasks', (req, res) => {
    const errors = validateTaskPayload(req.body);
    if (errors.length > 0) {
        return res.status(400).json({ message: 'Invalid task payload', errors });
    }

    const { title, description, status } = req.body;
    const newTask = {
        id: nextTaskId++,
        title: title.trim(),
        description,
        status
    };
    tasks.push(newTask);
    res.status(201).json(newTask);
});

// PUT /tasks/:id - Update a task
app.put('/tasks/:id', (req, res) => {
    const id = getTaskId(req.params.id);
    if (!id) {
        return res.status(400).json({ message: 'Task id must be a positive integer' });
    }

    const errors = validateTaskPayload(req.body, { partial: true });
    if (errors.length > 0) {
        return res.status(400).json({ message: 'Invalid task payload', errors });
    }

    const task = tasks.find(t => t.id === id);
    if (!task) {
        return res.status(404).json({ message: 'Task not found' });
    }

    if (Object.prototype.hasOwnProperty.call(req.body, 'title')) {
        task.title = req.body.title.trim();
    }
    if (Object.prototype.hasOwnProperty.call(req.body, 'description')) {
        task.description = req.body.description;
    }
    if (Object.prototype.hasOwnProperty.call(req.body, 'status')) {
        task.status = req.body.status;
    }

    res.json(task);
});

// DELETE /tasks/:id - Delete a task
app.delete('/tasks/:id', (req, res) => {
    const id = getTaskId(req.params.id);
    if (!id) {
        return res.status(400).json({ message: 'Task id must be a positive integer' });
    }

    const taskIndex = tasks.findIndex(t => t.id === id);
    if (taskIndex === -1) {
        return res.status(404).json({ message: 'Task not found' });
    }
    tasks.splice(taskIndex, 1);
    res.status(204).end();
});

app.listen(port, () => {
    console.log(`Server running at http://localhost:${port}`);
});
