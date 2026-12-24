import mongoose from "mongoose";
import dotenv from "dotenv";
import connectDB from "../src/config/database.js";
import User from "../src/models/User.js";
import Incident from "../src/models/Incident.js";
import Comment from "../src/models/Comment.js";
import Activity from "../src/models/Activity.js";
import { getTestDatabaseConfig } from "./helpers/testDbConfig.js";

dotenv.config();

const results = [];

const test = async (name, callback) => {
    try {
        await callback();
        results.push({ name, status: "PASS" });
        console.log(`[PASS] ${name}`);
    } catch (error) {
        results.push({ name, status: "FAIL" });
        console.error(`[FAIL] ${name}: ${error.message}`);
    }
};

const runTests = async () => {
    let testUser;
    let testIncident;

    try {
        // 1. Connect to isolated test MongoDB
        const { testUri, testDbName } = getTestDatabaseConfig();
        process.env.MONGODB_URI = testUri;
        process.env.MONGODB_DB_NAME = testDbName;
        await connectDB();
        console.log("\n========== DATABASE TESTS ==========\n");

        await test("MongoDB Atlas connection", async () => {
            if (mongoose.connection.readyState !== 1) {
                throw new Error("MongoDB connection unsuccessful");
            }
        });

        // Ensure the unique email index exists.
        await User.init();

        // 2. Create User
        await test("User creation", async () => {
            testUser = await User.create({
                name: "Test Engineer",
                email: `test_${Date.now()}@incidenthub.com`,
                password: "TestPassword123",
                role: "engineer"
            });

            if (!testUser._id) {
                throw new Error("User document was not created");
            }
        });

        // 3. Duplicate Email
        await test("Duplicate email rejected", async () => {
            try {
                await User.create({
                    name: "Duplicate Engineer",
                    email: testUser.email,
                    password: "AnotherPassword123",
                    role: "engineer"
                });

                throw new Error("Duplicate email was accepted");
            } catch (error) {
                if (error.code !== 11000) {
                    throw error;
                }
            }
        });

        // 4. Create Incident
        await test("Incident creation", async () => {
            testIncident = await Incident.create({
                title: "Test Server Outage",
                description: "Testing incident creation",
                severity: "high",
                category: "infrastructure",
                affectedService: "Test API",
                reportedBy: testUser._id
            });

            if (!testIncident._id) {
                throw new Error("Incident document was not created");
            }
        });

        // 5. Invalid Severity
        await test("Invalid severity rejected", async () => {
            try {
                await Incident.create({
                    title: "Invalid Severity Test",
                    description: "Testing invalid severity",
                    severity: "extreme",
                    category: "infrastructure",
                    affectedService: "Test API",
                    reportedBy: testUser._id
                });

                throw new Error("Invalid severity was accepted");
            } catch (error) {
                if (!(error instanceof mongoose.Error.ValidationError)) {
                    throw error;
                }
            }
        });

        // 6. Missing Incident Title
        await test("Missing incident title rejected", async () => {
            try {
                await Incident.create({
                    description: "Testing missing title",
                    severity: "medium",
                    category: "application",
                    affectedService: "Test API",
                    reportedBy: testUser._id
                });

                throw new Error("Incident without title was accepted");
            } catch (error) {
                if (!(error instanceof mongoose.Error.ValidationError)) {
                    throw error;
                }
            }
        });

        // 7. Create Comment
        await test("Comment creation", async () => {
            const comment = await Comment.create({
                incidentId: testIncident._id,
                userId: testUser._id,
                content: "Investigating the issue."
            });

            if (!comment._id) {
                throw new Error("Comment was not created");
            }
        });

        // 8. Create Activity
        await test("Activity creation", async () => {
            const activity = await Activity.create({
                incidentId: testIncident._id,
                performedBy: testUser._id,
                action: "INCIDENT_CREATED",
                description: "Test incident created"
            });

            if (!activity._id) {
                throw new Error("Activity was not created");
            }
        });

        // 9. Populate reportedBy
        await test("Populate reportedBy", async () => {
            const incident = await Incident.findById(testIncident._id)
                .populate("reportedBy");

            if (!incident.reportedBy) {
                throw new Error("reportedBy was not populated");
            }

            if (incident.reportedBy.email !== testUser.email) {
                throw new Error("Incorrect user retrieved");
            }
        });

        // 10. Query incidents by status
        await test("Query incidents by status", async () => {
            const incidents = await Incident.find({
                status: "open"
            });

            const found = incidents.some(
                incident => incident._id.equals(testIncident._id)
            );

            if (!found) {
                throw new Error("Test incident not found in open incidents");
            }
        });

    } catch (error) {
        console.error("\nDatabase test execution error:", error.message);

    } finally {
        // Cleanup test documents
        if (testIncident?._id) {
            await Comment.deleteMany({ incidentId: testIncident._id });
            await Activity.deleteMany({ incidentId: testIncident._id });
            await Incident.deleteOne({ _id: testIncident._id });
        }

        if (testUser?._id) {
            await User.deleteOne({ _id: testUser._id });
        }

        // Display results
        console.log("\n========== TEST RESULTS ==========\n");

        const passed = results.filter(r => r.status === "PASS").length;
        const failed = results.filter(r => r.status === "FAIL").length;

        console.log(`Total Tests: ${results.length}`);
        console.log(`Passed: ${passed}`);
        console.log(`Failed: ${failed}`);

        console.log("\n==================================\n");

        await mongoose.disconnect();

        if (failed > 0 || results.length !== 10) {
            process.exitCode = 1;
        }
    }
};

runTests();