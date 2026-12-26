CREATE DATABASE IF NOT EXISTS nvidia_coe CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
-- SQLAlchemy creates the normalized application tables on first startup.
-- Tables: users, projects, activities, activity_registrations, gpu_requests,
-- gpu_request_history, announcements, notifications, audit_logs.
