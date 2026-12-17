const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const crypto = require("crypto");
const dns = require("dns").promises;
const nodemailer = require("nodemailer");

const User = require("../models/User");

const router = express.Router();

// Gmail email transporter
const transporter = nodemailer.createTransport({
    service: "gmail",
    auth: {
        user: process.env.MAIL_USER,
        pass: process.env.MAIL_APP_PASSWORD
    }
});

const frontendURL = process.env.FRONTEND_URL || "http://localhost:5173";

// Authentication middleware
const authenticateToken = (req, res, next) => {
    const authHeader = req.headers.authorization;
    const token = authHeader && authHeader.split(" ")[1];

    if (!token) {
        return res.status(401).json({
            message: "Please login first."
        });
    }

    jwt.verify(token, process.env.JWT_SECRET, (err, decoded) => {
        if (err) {
            return res.status(403).json({
                message: "Invalid or expired token."
            });
        }

        req.userId = decoded.userId;
        next();
    });
};

// Gmail validation
async function validateGmail(email) {
    const gmailRegex = /^[a-zA-Z0-9](?:[a-zA-Z0-9._%+-]*[a-zA-Z0-9])?@gmail\.com$/i;

    if (!gmailRegex.test(email)) {
        return false;
    }

    try {
        const records = await dns.resolveMx("gmail.com");
        return records.length > 0;
    } catch (error) {
        return false;
    }
}

// Send email helper
async function sendEmail(to, subject, html) {
    await transporter.sendMail({
        from: `"ExpenseEase" <${process.env.MAIL_USER}>`,
        to,
        subject,
        html
    });
}

// REGISTER
router.post("/register", async (req, res) => {
    try {
        const { name, email, password } = req.body;

        if (!name || !email || !password) {
            return res.status(400).json({
                message: "All fields are required."
            });
        }

        const cleanEmail = email.toLowerCase().trim();

        if (password.length < 6) {
            return res.status(400).json({
                message: "Password must be at least 6 characters."
            });
        }

        if (!(await validateGmail(cleanEmail))) {
            return res.status(400).json({
                message: "Please enter a valid Gmail address."
            });
        }

        const existingUser = await User.findOne({
            email: cleanEmail
        });

        if (existingUser) {
            return res.status(409).json({
                message: existingUser.isVerified
                    ? "Email is already registered. Please login."
                    : "This email is already registered but not verified. Please request a new verification email."
            });
        }

        const hashedPassword = await bcrypt.hash(password, 10);

        const verificationToken = crypto.randomBytes(32).toString("hex");

        const hashedVerificationToken = crypto
            .createHash("sha256")
            .update(verificationToken)
            .digest("hex");

        const user = await User.create({
            name: name.trim(),
            email: cleanEmail,
            password: hashedPassword,
            isVerified: false,
            verificationToken: hashedVerificationToken,
            verificationTokenExpires: Date.now() + 15 * 60 * 1000
        });

        const verificationLink =
            `${frontendURL}/?verifyToken=${verificationToken}`;

        await sendEmail(
            cleanEmail,
            "Verify Your ExpenseEase Account",
            `
                <div style="font-family:Arial,sans-serif;max-width:600px;margin:auto;padding:25px;">
                    <h2 style="color:#2563eb;">Welcome to ExpenseEase!</h2>

                    <p>Hello ${user.name},</p>

                    <p>Thank you for creating an ExpenseEase account.</p>

                    <p>Please click the button below to verify your email address.</p>

                    <a href="${verificationLink}"
                       style="display:inline-block;padding:13px 25px;background:#2563eb;color:white;text-decoration:none;border-radius:6px;">
                       Verify My Email
                    </a>

                    <p>This link expires in 15 minutes.</p>

                    <p>If you did not create this account, please ignore this email.</p>
                </div>
            `
        );

        res.status(201).json({
            message: "Account created! Please check your Gmail inbox and verify your email before logging in."
        });

    } catch (error) {
        console.error("Registration error:", error);

        res.status(500).json({
            message: "Registration failed. Please check your email configuration and try again."
        });
    }
});

// VERIFY EMAIL
router.get("/verify-email/:token", async (req, res) => {
    try {
        const hashedToken = crypto
            .createHash("sha256")
            .update(req.params.token)
            .digest("hex");

        const user = await User.findOne({
            verificationToken: hashedToken,
            verificationTokenExpires: { $gt: Date.now() }
        });

        if (!user) {
            return res.status(400).send(`
                <h2>Verification link expired or invalid.</h2>
                <p>Please request a new verification email.</p>
            `);
        }

        user.isVerified = true;
        user.verificationToken = null;
        user.verificationTokenExpires = null;

        await user.save();

        res.redirect(`${frontendURL}/?verified=success`);

    } catch (error) {
        console.error("Email verification error:", error);

        res.status(500).send("Email verification failed.");
    }
});

// RESEND VERIFICATION EMAIL
router.post("/resend-verification", async (req, res) => {
    try {
        const { email } = req.body;

        if (!email) {
            return res.status(400).json({
                message: "Email is required."
            });
        }

        const user = await User.findOne({
            email: email.toLowerCase().trim()
        });

        if (!user) {
            return res.json({
                message: "If an unverified account exists, a verification email will be sent."
            });
        }

        if (user.isVerified) {
            return res.json({
                message: "This email is already verified. Please login."
            });
        }

        const verificationToken = crypto.randomBytes(32).toString("hex");

        user.verificationToken = crypto
            .createHash("sha256")
            .update(verificationToken)
            .digest("hex");

        user.verificationTokenExpires = Date.now() + 15 * 60 * 1000;

        await user.save();

        const verificationLink =
            `${frontendURL}/?verifyToken=${verificationToken}`;

        await sendEmail(
            user.email,
            "Verify Your ExpenseEase Account",
            `
                <h2>Verify your ExpenseEase account</h2>
                <p>Click the link below to verify your email:</p>
                <a href="${verificationLink}">Verify Email</a>
                <p>This link expires in 15 minutes.</p>
            `
        );

        res.json({
            message: "A new verification email has been sent."
        });

    } catch (error) {
        console.error("Resend verification error:", error);

        res.status(500).json({
            message: "Unable to send verification email."
        });
    }
});

// LOGIN
router.post("/login", async (req, res) => {
    try {
        const { email, password } = req.body;

        if (!email || !password) {
            return res.status(400).json({
                message: "Email and password are required."
            });
        }

        const user = await User.findOne({
            email: email.toLowerCase().trim()
        });

        if (!user) {
            return res.status(401).json({
                message: "Invalid email or password."
            });
        }

        if (!user.isVerified) {
            return res.status(403).json({
                message: "Please verify your Gmail address before logging in."
            });
        }

        const isMatch = await bcrypt.compare(password, user.password);

        if (!isMatch) {
            return res.status(401).json({
                message: "Invalid email or password."
            });
        }

        const token = jwt.sign(
            { userId: user._id },
            process.env.JWT_SECRET,
            { expiresIn: "7d" }
        );

        res.json({
            message: "Login successful.",
            token,
            user: {
                id: user._id,
                name: user.name,
                email: user.email
            }
        });

    } catch (error) {
        console.error("Login error:", error);

        res.status(500).json({
            message: "Login failed."
        });
    }
});

// CHANGE PASSWORD
router.post("/change-password", authenticateToken, async (req, res) => {
    try {
        const { currentPassword, newPassword } = req.body;

        if (!currentPassword || !newPassword) {
            return res.status(400).json({
                message: "Please enter both passwords."
            });
        }

        if (newPassword.length < 6) {
            return res.status(400).json({
                message: "New password must be at least 6 characters."
            });
        }

        const user = await User.findById(req.userId);

        if (!user) {
            return res.status(404).json({
                message: "User not found."
            });
        }

        const isMatch = await bcrypt.compare(
            currentPassword,
            user.password
        );

        if (!isMatch) {
            return res.status(400).json({
                message: "Current password is incorrect."
            });
        }

        user.password = await bcrypt.hash(newPassword, 10);

        user.resetPasswordToken = null;
        user.resetPasswordExpires = null;

        await user.save();

        res.json({
            message: "Password changed successfully."
        });

    } catch (error) {
        console.error("Change password error:", error);

        res.status(500).json({
            message: "Unable to change password."
        });
    }
});

// FORGOT PASSWORD
router.post("/forgot-password", async (req, res) => {
    try {
        const { email } = req.body;

        if (!email) {
            return res.status(400).json({
                message: "Email is required."
            });
        }

        const user = await User.findOne({
            email: email.toLowerCase().trim(),
            isVerified: true
        });

        if (!user) {
            return res.json({
                message: "If a verified account exists, a password reset link will be sent."
            });
        }

        const resetToken = crypto.randomBytes(32).toString("hex");

        user.resetPasswordToken = crypto
            .createHash("sha256")
            .update(resetToken)
            .digest("hex");

        user.resetPasswordExpires = Date.now() + 15 * 60 * 1000;

        await user.save();

        const resetLink = `${frontendURL}/?resetToken=${resetToken}`;

        await sendEmail(
            user.email,
            "Reset Your ExpenseEase Password",
            `
                <div style="font-family:Arial,sans-serif;max-width:600px;margin:auto;padding:25px;">
                    <h2 style="color:#2563eb;">Password Reset Request</h2>

                    <p>Hello ${user.name},</p>

                    <p>Click below to reset your ExpenseEase password.</p>

                    <a href="${resetLink}"
                       style="display:inline-block;padding:13px 25px;background:#2563eb;color:white;text-decoration:none;border-radius:6px;">
                       Reset Password
                    </a>

                    <p>This link expires in 15 minutes.</p>

                    <p>If you did not request this, ignore this email.</p>
                </div>
            `
        );

        res.json({
            message: "If a verified account exists, a password reset link will be sent."
        });

    } catch (error) {
        console.error("Forgot password error:", error);

        res.status(500).json({
            message: "Unable to send password reset email."
        });
    }
});

// RESET PASSWORD
router.post("/reset-password/:token", async (req, res) => {
    try {
        const { newPassword } = req.body;

        if (!newPassword || newPassword.length < 6) {
            return res.status(400).json({
                message: "Password must be at least 6 characters."
            });
        }

        const hashedToken = crypto
            .createHash("sha256")
            .update(req.params.token)
            .digest("hex");

        const user = await User.findOne({
            resetPasswordToken: hashedToken,
            resetPasswordExpires: { $gt: Date.now() },
            isVerified: true
        });

        if (!user) {
            return res.status(400).json({
                message: "Password reset link is invalid or expired."
            });
        }

        user.password = await bcrypt.hash(newPassword, 10);

        user.resetPasswordToken = null;
        user.resetPasswordExpires = null;

        await user.save();

        res.json({
            message: "Password reset successfully. You can now login."
        });

    } catch (error) {
        console.error("Reset password error:", error);

        res.status(500).json({
            message: "Unable to reset password."
        });
    }
});

module.exports = router;