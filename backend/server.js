
const express = require("express");
const Database = require("better-sqlite3");
const path = require("path");
const fs = require("fs");
const session = require("express-session");

const app = express();
const PORT = process.env.PORT || 3000;

const isProduction = process.env.NODE_ENV === "production";

if (
    isProduction &&
    (!process.env.SESSION_SECRET ||
     !process.env.ADMIN_USERNAME ||
     !process.env.ADMIN_PASSWORD)
) {
    throw new Error("Required security environment variables are missing");
}

if (isProduction) {
    app.set("trust proxy", 1);
}

// Middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Session Configuration
app.use(session({
    secret: process.env.SESSION_SECRET || "local-development-secret",
    resave: false,
    saveUninitialized: false,
    cookie: {
        httpOnly: true,
        secure: isProduction,
        sameSite: "lax"
    }
}));

// Database Connection
const dbPath = process.env.DB_PATH ||
    path.join(__dirname, "../database/complaints.db");

fs.mkdirSync(path.dirname(dbPath), { recursive: true });

const db = new Database(dbPath);

// Create Complaints Table
db.exec(`
    CREATE TABLE IF NOT EXISTS complaints (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        employee_id TEXT NOT NULL,
        email TEXT NOT NULL,
        mobile TEXT NOT NULL,
        location TEXT NOT NULL,
        department TEXT NOT NULL,
        equipment TEXT NOT NULL,
        description TEXT NOT NULL,
        priority TEXT NOT NULL,
        status TEXT DEFAULT 'Raised',
        technician TEXT DEFAULT 'Not Assigned',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
`);

// Check Technician Column
let columns = db.prepare("PRAGMA table_info(complaints)").all();

if (!columns.some(column => column.name === "technician")) {
    db.exec("ALTER TABLE complaints ADD COLUMN technician TEXT DEFAULT 'Not Assigned'");
}

// Add alert tracking column
columns = db.prepare("PRAGMA table_info(complaints)").all();

if (!columns.some(column => column.name === "alert_sent")) {
    db.exec("ALTER TABLE complaints ADD COLUMN alert_sent INTEGER DEFAULT 0");
}

// Protect Admin Dashboard
app.get("/admin.html", (req, res) => {
    if (!req.session.isAdmin) {
        return res.redirect("/admin-login.html");
    }

    res.sendFile(path.join(__dirname, "../public/admin.html"));
});

// Home Page
app.get("/", (req, res) => {
    res.sendFile(path.join(__dirname, "../public/home.html"));
});

// Serve Website Files
app.use(express.static(path.join(__dirname, "../public")));

// Admin Login API
app.post("/api/admin/login", (req, res) => {
    const { username, password } = req.body;

    const adminUsername = process.env.ADMIN_USERNAME || "admin";
    const adminPassword = process.env.ADMIN_PASSWORD || "admin123";

    if (username === adminUsername && password === adminPassword) {
        req.session.isAdmin = true;

        return res.json({
            success: true,
            message: "Login successful!"
        });
    }

    res.status(401).json({
        success: false,
        message: "Invalid username or password!"
    });
});

// Admin Logout API
app.post("/api/admin/logout", (req, res) => {
    req.session.destroy(error => {
        if (error) {
            return res.status(500).json({
                message: "Unable to logout"
            });
        }

        res.clearCookie("connect.sid");

        res.json({
            success: true,
            message: "Logged out successfully!"
        });
    });
});

// Admin Authentication
function checkAdmin(req, res, next) {
    if (!req.session.isAdmin) {
        return res.status(401).json({
            message: "Please login as admin"
        });
    }

    next();
}

// ESP32 Hardware API
app.post("/api/hardware", (req, res) => {
    const { device, status } = req.body;

    try {
        const stmt = db.prepare(`
            INSERT INTO complaints
            (
                name, employee_id, email, mobile, location,
                department, equipment, description, priority
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        `);

        const result = stmt.run(
            "Hardware Alert",
            "ESP32",
            "hardware@complaintportal.com",
            "0000000000",
            "Hardware Unit",
            "Hardware",
            device || "ESP32",
            status || "Complaint Alert",
            "High"
        );

        console.log("ESP32 Complaint Created:", result.lastInsertRowid);

        return res.status(201).json({
            success: true,
            message: "Hardware complaint created successfully!",
            complaintId: result.lastInsertRowid
        });

    } catch (error) {
        console.error("Hardware Complaint Error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to create hardware complaint"
        });
    }
});

// ESP32 checks for new High-priority WEBSITE complaints
app.get("/api/hardware/alerts", (req, res) => {
    try {
        const getAlert = db.transaction(() => {
            const alert = db.prepare(`
                SELECT id
                FROM complaints
                WHERE priority = 'High'
                AND employee_id != 'ESP32'
                AND alert_sent = 0
                ORDER BY id ASC
                LIMIT 1
            `).get();

            if (!alert) {
                return null;
            }

            db.prepare(`
                UPDATE complaints
                SET alert_sent = 1
                WHERE id = ?
            `).run(alert.id);

            return alert;
        });

        const alert = getAlert();

        res.json({
            alert: alert !== null,
            complaintId: alert ? alert.id : null
        });

    } catch (error) {
        console.error("Hardware Alert Check Error:", error);

        res.status(500).json({
            alert: false,
            message: "Unable to check alerts"
        });
    }
});

// Test API
app.get("/api/test", (req, res) => {
    res.json({
        message: "Complaint Portal Backend is running!"
    });
});

// Submit Normal Complaint
app.post("/api/complaints", (req, res) => {
    const {
        name,
        employeeId,
        email,
        mobile,
        location,
        department,
        equipment,
        description,
        priority
    } = req.body;

    try {
        const stmt = db.prepare(`
            INSERT INTO complaints
            (
                name, employee_id, email, mobile, location,
                department, equipment, description, priority
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        `);

        const result = stmt.run(
            name,
            employeeId,
            email,
            mobile,
            location,
            department,
            equipment,
            description,
            priority
        );

        res.status(201).json({
            message: "Complaint submitted successfully!",
            complaintId: result.lastInsertRowid
        });

    } catch (error) {
        console.error("Complaint Error:", error);

        res.status(500).json({
            message: "Unable to submit complaint"
        });
    }
});

// Get All Complaints (Admin Only)
app.get("/api/complaints", checkAdmin, (req, res) => {
    try {
        const complaints = db.prepare(
            "SELECT * FROM complaints ORDER BY created_at DESC"
        ).all();

        res.json(complaints);

    } catch (error) {
        console.error(error);

        res.status(500).json({
            message: "Unable to fetch complaints"
        });
    }
});

// Update Complaint Status
app.put("/api/complaints/:id/status", checkAdmin, (req, res) => {
    const { status } = req.body;

    const allowedStatuses = [
        "Raised",
        "Assigned",
        "In Progress",
        "Resolved"
    ];

    if (!allowedStatuses.includes(status)) {
        return res.status(400).json({
            message: "Invalid status"
        });
    }

    const result = db.prepare(
        "UPDATE complaints SET status = ? WHERE id = ?"
    ).run(status, req.params.id);

    if (result.changes === 0) {
        return res.status(404).json({
            message: "Complaint not found"
        });
    }

    res.json({
        message: "Status updated successfully!"
    });
});

// Assign Technician
app.put("/api/complaints/:id/technician", checkAdmin, (req, res) => {
    const { technician } = req.body;

    const result = db.prepare(
        "UPDATE complaints SET technician = ? WHERE id = ?"
    ).run(technician, req.params.id);

    if (result.changes === 0) {
        return res.status(404).json({
            message: "Complaint not found"
        });
    }

    res.json({
        message: "Technician assigned successfully!"
    });
});

// Start Server
app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});
