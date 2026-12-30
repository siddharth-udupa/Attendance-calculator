import express from 'express';
import { resetSemester, getAttendance, saveTimetable, getAttendanceLogs, saveAttendanceLogs } from "../controllers/attendance.controller.js";
import { authMiddleware } from "../middleware/auth.middleware.js";

const router = express.Router();


router.use(authMiddleware);

router.get("/", getAttendance);
router.post("/reset", resetSemester);
router.post("/timetable", saveTimetable);
router.get("/logs", getAttendanceLogs);
router.post("/logs", saveAttendanceLogs);


export default router;