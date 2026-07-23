// ============================================================================
// PHASE 3: MONGODB → SUPABASE DATA MIGRATION (CORRECTED VERSION)
// ============================================================================
// This script migrates data from MongoDB backup to Supabase
// Usage: node 002_migrate_data_fixed.js [--dry-run]
//
// CRITICAL FIXES:
// - All field names verified against live Supabase schema
// - sender_role derived from users table for messages
// - No invented fields (current_supervisor removed)
// - Skip-if-exists logic for all tables
// - Handles 22 already-migrated users + 13 already-migrated notifications
// ============================================================================

import dotenv from 'dotenv';
import { createClient } from '@supabase/supabase-js';
import fs from 'fs';
import { BSON } from 'bson';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

dotenv.config({ path: join(__dirname, '../.env') });

// ============================================================================
// Configuration
// ============================================================================
const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY;
const DRY_RUN = process.argv.includes('--dry-run');

const supabaseAdmin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

// ============================================================================
// Statistics Tracking
// ============================================================================
const stats = {
  users: { total: 0, migrated: 0, skipped: 0, errors: 0, errorDetails: [] },
  students: { total: 0, migrated: 0, skipped: 0, errors: 0, errorDetails: [], orphaned: [] },
  supervisor_scores: { total: 0, migrated: 0, skipped: 0, errors: 0, errorDetails: [], orphaned: [], legacyBackfilled: [] },
  final_results: { total: 0, migrated: 0, skipped: 0, errors: 0, errorDetails: [], orphaned: [] },
  student_feedback: { total: 0, migrated: 0, skipped: 0, errors: 0, errorDetails: [], orphaned: [] },
  messages: { total: 0, migrated: 0, skipped: 0, errors: 0, errorDetails: [], orphaned: [] },
  notifications: { total: 0, migrated: 0, skipped: 0, errors: 0, errorDetails: [], orphaned: [] },
  journal_entries: { total: 0, migrated: 0, skipped: 0, errors: 0, errorDetails: [], orphaned: [] }
};

// UUID mapping: MongoDB ObjectId -> Supabase UUID
const userIdMap = new Map(); // MongoDB _id -> Supabase UUID
const studentIdMap = new Map(); // MongoDB _id -> Supabase UUID

// ============================================================================
// Helper: Read BSON collection
// ============================================================================
function readBSONCollection(collectionName) {
  const bsonPath = join(__dirname, `../../mongodb-backup-2026-07-22/rori-hotel/${collectionName}.bson`);
  
  if (!fs.existsSync(bsonPath)) {
    return [];
  }
  
  const bsonData = fs.readFileSync(bsonPath);
  const docs = [];
  let offset = 0;
  
  while (offset < bsonData.length) {
    try {
      const docSize = bsonData.readInt32LE(offset);
      const docBuffer = bsonData.slice(offset, offset + docSize);
      const doc = BSON.deserialize(docBuffer);
      docs.push(doc);
      offset += docSize;
    } catch (err) {
      break;
    }
  }
  
  return docs;
}

// ============================================================================
// Helper: Transform notifications object to columns
// ============================================================================
function transformNotifications(notifications) {
  return {
    email_notifications: notifications?.email ?? true,
    message_alerts: notifications?.message ?? true,
    application_alerts: notifications?.application ?? true,
    new_application_alerts: notifications?.newApplication ?? true,
    score_alerts: notifications?.score ?? true
  };
}

// ============================================================================
// STEP 1: Migrate Users
// ============================================================================
async function migrateUsers() {
  console.log('👥 STEP 1: Migrating users...');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  
  const users = readBSONCollection('users');
  stats.users.total = users.length;
  
  console.log(`   Found ${users.length} users in MongoDB backup`);
  
  if (DRY_RUN) {
    console.log('   🔍 DRY RUN: Validating users...\n');
  }
  
  for (const mongoUser of users) {
    try {
      const passwordHash = mongoUser.passwordHash || mongoUser.password;
      
      // ========================================================================
      // SKIP IF ALREADY EXISTS - Check auth.users
      // ========================================================================
      const { data: existingAuthUsers } = await supabaseAdmin.auth.admin.listUsers();
      const alreadyExists = existingAuthUsers.users.find(u => u.email === mongoUser.email);
      
      if (alreadyExists) {
        userIdMap.set(mongoUser._id.toString(), alreadyExists.id);
        if (DRY_RUN || !stats.users.skipped) {
          console.log(`   ⏭️  SKIPPED: ${mongoUser.email} (already exists)`);
        }
        stats.users.skipped++;
        stats.users.migrated++;
        continue;
      }
      
      if (DRY_RUN) {
        console.log(`   ✓ ${mongoUser.email} (${mongoUser.role})`);
        console.log(`      - Bcrypt hash: ${passwordHash?.substring(0, 20) || 'MISSING'}...`);
        
        const fakeUUID = `dry-run-${mongoUser._id.toString()}`;
        userIdMap.set(mongoUser._id.toString(), fakeUUID);
        stats.users.migrated++;
      } else {
        // Real migration
        if (!passwordHash) {
          throw new Error(`No password hash found for user ${mongoUser.email}`);
        }
        
        const tempPassword = Math.random().toString(36).slice(-16);
        
        const { data: authUser, error: authError } = await supabaseAdmin.auth.admin.createUser({
          email: mongoUser.email,
          password: tempPassword,
          email_confirm: true,
          user_metadata: {
            full_name: mongoUser.fullName,
            role: mongoUser.role
          }
        });
        
        if (authError) {
          throw new Error(`Auth creation failed: ${authError.message}`);
        }
        
        const authUUID = authUser.user.id;
        
        // Update password hash
        const { error: pwdError } = await supabaseAdmin.rpc('update_auth_password', {
          user_id: authUUID,
          bcrypt_hash: passwordHash
        });
        
        if (pwdError) {
          throw new Error(`Password update failed: ${pwdError.message}`);
        }
        
        // Insert into public.users
        const publicUserData = {
          id: authUUID,
          full_name: mongoUser.fullName,
          email: mongoUser.email,
          password_hash: passwordHash,
          role: mongoUser.role,
          college_name: mongoUser.collegeName || '',
          profile_photo: mongoUser.profilePhoto || null,
          photo_locked: mongoUser.photoLocked || false,
          is_banned: mongoUser.isBanned || false,
          banned_at: mongoUser.bannedAt || null,
          banned_by: mongoUser.bannedBy ? userIdMap.get(mongoUser.bannedBy.toString()) : null,
          ban_reason: mongoUser.banReason || null,
          ...transformNotifications(mongoUser.notifications),
          created_at: mongoUser.createdAt || new Date().toISOString(),
          updated_at: mongoUser.updatedAt || new Date().toISOString()
        };
        
        const { error: insertError } = await supabaseAdmin
          .from('users')
          .insert(publicUserData);
        
        if (insertError) {
          throw new Error(`Public user insert failed: ${insertError.message}`);
        }
        
        userIdMap.set(mongoUser._id.toString(), authUUID);
        stats.users.migrated++;
        console.log(`   ✓ Migrated: ${mongoUser.email} → ${authUUID}`);
      }
      
    } catch (error) {
      stats.users.errors++;
      stats.users.errorDetails.push({
        email: mongoUser.email,
        error: error.message
      });
      console.error(`   ✗ Error: ${mongoUser.email} - ${error.message}`);
    }
  }
  
  if (stats.users.skipped > 1) {
    console.log(`   (${stats.users.skipped} users already existed, skipped)`);
  }
  console.log(`\n   Summary: ${stats.users.migrated}/${stats.users.total} migrated, ${stats.users.skipped} skipped, ${stats.users.errors} errors\n`);
}

// Continue in next part due to length...

// ============================================================================
// STEP 2: Migrate Students
// ============================================================================
async function migrateStudents() {
  console.log('🎓 STEP 2: Migrating students...');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  
  const students = readBSONCollection('students');
  stats.students.total = students.length;
  
  console.log(`   Found ${students.length} students in MongoDB backup`);
  
  if (DRY_RUN) {
    console.log('   🔍 DRY RUN: Validating students...\n');
  }
  
  for (const mongoStudent of students) {
    try {
      const userId = userIdMap.get(mongoStudent.userId.toString());
      
      if (!userId) {
        stats.students.orphaned.push({
          mongoId: mongoStudent._id.toString(),
          userId: mongoStudent.userId.toString(),
          reason: 'User not found in migration map'
        });
        stats.students.errors++;
        if (!DRY_RUN) {
          console.error(`   ✗ Orphaned: Student has no migrated user (userId: ${mongoStudent.userId})`);
        }
        continue;
      }
      
      // ========================================================================
      // SKIP IF ALREADY EXISTS
      // ========================================================================
      if (!DRY_RUN) {
        const { data: existing } = await supabaseAdmin
          .from('students')
          .select('id')
          .eq('user_id', userId)
          .single();
        
        if (existing) {
          studentIdMap.set(mongoStudent._id.toString(), existing.id);
          stats.students.skipped++;
          stats.students.migrated++;
          continue;
        }
      }
      
      const collegeManagerId = mongoStudent.collegeManagerId 
        ? userIdMap.get(mongoStudent.collegeManagerId.toString())
        : null;
      
      // ========================================================================
      // VERIFIED FIELDS FROM LIVE SCHEMA - NO current_supervisor, NO university, NO gpa
      // ========================================================================
      const studentData = {
        user_id: userId,
        university_name: mongoStudent.universityName || null,
        student_id_number: mongoStudent.studentIdNumber || null,
        department_preference: mongoStudent.departmentPreference || null,
        current_department: mongoStudent.currentDepartment || null,
        completed_departments: mongoStudent.completedDepartments || [],
        department_rotation_order: mongoStudent.departmentRotationOrder || [],
        phone_number: mongoStudent.phoneNumber || null,
        profile_photo: mongoStudent.profilePhoto || null,
        internship_letter: mongoStudent.internshipLetter || null,
        status: mongoStudent.status || 'pending',
        rejection_note: mongoStudent.rejectionNote || null,
        start_date: mongoStudent.startDate || null,
        end_date: mongoStudent.endDate || null,
        is_approved_for_grading: mongoStudent.isApprovedForGrading || false,
        college_name: mongoStudent.collegeName || '',
        college_manager_id: collegeManagerId,
        result_published_by_college: mongoStudent.resultPublishedByCollege || false,
        college_published_at: mongoStudent.collegePublishedAt || null,
        created_at: mongoStudent.createdAt || new Date().toISOString(),
        updated_at: mongoStudent.updatedAt || new Date().toISOString()
      };
      
      if (DRY_RUN) {
        const fakeUUID = `dry-run-student-${mongoStudent._id.toString()}`;
        studentIdMap.set(mongoStudent._id.toString(), fakeUUID);
        stats.students.migrated++;
        console.log(`   ✓ ${mongoStudent.userId} → Student (${mongoStudent.status})`);
      } else {
        const { data: insertedStudent, error } = await supabaseAdmin
          .from('students')
          .insert(studentData)
          .select('id')
          .single();
        
        if (error) {
          throw new Error(error.message);
        }
        
        studentIdMap.set(mongoStudent._id.toString(), insertedStudent.id);
        stats.students.migrated++;
        console.log(`   ✓ Migrated: Student ${insertedStudent.id}`);
      }
      
    } catch (error) {
      stats.students.errors++;
      stats.students.errorDetails.push({
        mongoId: mongoStudent._id.toString(),
        error: error.message
      });
      console.error(`   ✗ Error: ${error.message}`);
    }
  }
  
  if (stats.students.skipped > 0) {
    console.log(`   (${stats.students.skipped} students already existed, skipped)`);
  }
  console.log(`\n   Summary: ${stats.students.migrated}/${stats.students.total} migrated, ${stats.students.skipped} skipped, ${stats.students.errors} errors\n`);
}

// ============================================================================
// STEP 3: Migrate Supervisor Scores (with Legacy Score Backfill)
// ============================================================================
const legacyBackfillLog = {
  migration_date: new Date().toISOString(),
  mode: DRY_RUN ? 'DRY_RUN' : 'LIVE',
  total_backfilled: 0,
  explanation: "These supervisor scores were migrated from legacy single-score format where only the overall score existed. The 4 sub-scores (technical_skills, communication, teamwork, professionalism) were set equal to the historical score to satisfy NOT NULL constraints and allow the auto-calculation trigger to work correctly. These sub-scores are estimates, not independently graded.",
  backfilled_records: []
};

async function migrateSupervisorScores() {
  console.log('📊 STEP 3: Migrating supervisor scores...');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  
  const scores = readBSONCollection('supervisorscores');
  stats.supervisor_scores.total = scores.length;
  
  console.log(`   Found ${scores.length} supervisor scores in MongoDB backup`);
  
  if (DRY_RUN) {
    console.log('   🔍 DRY RUN: Validating supervisor scores...\n');
  }
  
  for (const mongoScore of scores) {
    try {
      const studentId = studentIdMap.get(mongoScore.studentId.toString());
      const supervisorId = userIdMap.get(mongoScore.supervisorId.toString());
      
      if (!studentId) {
        stats.supervisor_scores.orphaned.push({
          mongoId: mongoScore._id.toString(),
          studentId: mongoScore.studentId.toString(),
          reason: 'Student not found in migration map'
        });
        stats.supervisor_scores.errors++;
        continue;
      }
      
      if (!supervisorId) {
        stats.supervisor_scores.orphaned.push({
          mongoId: mongoScore._id.toString(),
          supervisorId: mongoScore.supervisorId.toString(),
          reason: 'Supervisor not found in migration map'
        });
        stats.supervisor_scores.errors++;
        continue;
      }
      
      // ========================================================================
      // SKIP IF ALREADY EXISTS
      // ========================================================================
      if (!DRY_RUN) {
        const { data: existing } = await supabaseAdmin
          .from('supervisor_scores')
          .select('id')
          .eq('student_id', studentId)
          .eq('supervisor_id', supervisorId)
          .eq('department', mongoScore.department)
          .single();
        
        if (existing) {
          stats.supervisor_scores.skipped++;
          stats.supervisor_scores.migrated++;
          continue;
        }
      }
      
      // ========================================================================
      // LEGACY SCORE BACKFILL DETECTION
      // ========================================================================
      let technicalSkills = mongoScore.technicalSkills;
      let communication = mongoScore.communication;
      let teamwork = mongoScore.teamwork;
      let professionalism = mongoScore.professionalism;
      let comments = mongoScore.comments || '';
      let isLegacyBackfill = false;
      
      // Check if this is a legacy single-score record (no sub-scores, only overall score)
      if (
        (technicalSkills === undefined || technicalSkills === null) &&
        (communication === undefined || communication === null) &&
        (teamwork === undefined || teamwork === null) &&
        (professionalism === undefined || professionalism === null) &&
        mongoScore.score !== undefined &&
        mongoScore.score !== null
      ) {
        // Backfill: set all 4 sub-scores equal to historical score
        technicalSkills = mongoScore.score;
        communication = mongoScore.score;
        teamwork = mongoScore.score;
        professionalism = mongoScore.score;
        isLegacyBackfill = true;
        
        // NOTE: supervisor_scores table has NO 'comments' column
        // Legacy note is logged to backfill file only
        
        // Log this backfill
        legacyBackfillLog.backfilled_records.push({
          mongoId: mongoScore._id.toString(),
          studentId: DRY_RUN ? `dry-run-student-${mongoScore.studentId}` : studentId,
          supervisorId: DRY_RUN ? `dry-run-${mongoScore.supervisorId}` : supervisorId,
          department: mongoScore.department,
          originalScore: mongoScore.score,
          backfilledSubScores: {
            technical_skills: technicalSkills,
            communication: communication,
            teamwork: teamwork,
            professionalism: professionalism
          },
          migratedAt: new Date().toISOString()
        });
        
        legacyBackfillLog.total_backfilled++;
        stats.supervisor_scores.legacyBackfilled.push(mongoScore._id.toString());
      }
      
      // ========================================================================
      // VERIFIED FIELDS FROM PHASE 1 SQL - NO 'comments' column
      // ========================================================================
      const scoreData = {
        student_id: studentId,
        supervisor_id: supervisorId,
        department: mongoScore.department,
        technical_skills: technicalSkills,
        communication: communication,
        teamwork: teamwork,
        professionalism: professionalism,
        submitted_at: mongoScore.submittedAt || mongoScore.evaluatedAt || new Date().toISOString(),
        created_at: mongoScore.createdAt || new Date().toISOString(),
        updated_at: mongoScore.updatedAt || new Date().toISOString()
      };
      
      if (DRY_RUN) {
        stats.supervisor_scores.migrated++;
        const marker = isLegacyBackfill ? ' (LEGACY BACKFILLED)' : '';
        console.log(`   ✓ Score: ${mongoScore.department} - ${mongoScore.score || 'calculated'}${marker}`);
      } else {
        const { error } = await supabaseAdmin
          .from('supervisor_scores')
          .insert(scoreData);
        
        if (error) {
          throw new Error(error.message);
        }
        
        stats.supervisor_scores.migrated++;
        const marker = isLegacyBackfill ? ' (LEGACY BACKFILLED)' : '';
        console.log(`   ✓ Migrated: ${mongoScore.department} score${marker}`);
      }
      
    } catch (error) {
      stats.supervisor_scores.errors++;
      stats.supervisor_scores.errorDetails.push({
        mongoId: mongoScore._id.toString(),
        error: error.message
      });
      console.error(`   ✗ Error: ${error.message}`);
    }
  }
  
  if (stats.supervisor_scores.skipped > 0) {
    console.log(`   (${stats.supervisor_scores.skipped} scores already existed, skipped)`);
  }
  if (legacyBackfillLog.total_backfilled > 0) {
    console.log(`   ⚠️  ${legacyBackfillLog.total_backfilled} legacy scores backfilled (sub-scores estimated)`);
  }
  console.log(`\n   Summary: ${stats.supervisor_scores.migrated}/${stats.supervisor_scores.total} migrated, ${stats.supervisor_scores.skipped} skipped, ${stats.supervisor_scores.errors} errors\n`);
}

// ============================================================================
// STEP 4: Migrate Final Results
// ============================================================================
async function migrateFinalResults() {
  console.log('🎯 STEP 4: Migrating final results...');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  
  const finalResults = readBSONCollection('finalresults');
  stats.final_results.total = finalResults.length;
  
  console.log(`   Found ${finalResults.length} final results in MongoDB backup`);
  
  if (finalResults.length === 0) {
    console.log('   (Collection is empty, nothing to migrate)\n');
    return;
  }
  
  if (DRY_RUN) {
    console.log('   🔍 DRY RUN: Validating final results...\n');
  }
  
  for (const mongoResult of finalResults) {
    try {
      const studentId = studentIdMap.get(mongoResult.studentId.toString());
      
      if (!studentId) {
        stats.final_results.orphaned.push({
          mongoId: mongoResult._id.toString(),
          studentId: mongoResult.studentId.toString(),
          reason: 'Student not found in migration map'
        });
        stats.final_results.errors++;
        continue;
      }
      
      // ========================================================================
      // SKIP IF ALREADY EXISTS
      // ========================================================================
      if (!DRY_RUN) {
        const { data: existing } = await supabaseAdmin
          .from('final_results')
          .select('id')
          .eq('student_id', studentId)
          .single();
        
        if (existing) {
          stats.final_results.skipped++;
          stats.final_results.migrated++;
          continue;
        }
      }
      
      const resultData = {
        student_id: studentId,
        fb_score: mongoResult.fbScore || null,
        kitchen_score: mongoResult.kitchenScore || null,
        housekeeping_score: mongoResult.housekeepingScore || null,
        fb_feedback: mongoResult.fbFeedback || null,
        kitchen_feedback: mongoResult.kitchenFeedback || null,
        housekeeping_feedback: mongoResult.housekeepingFeedback || null,
        badges: mongoResult.badges || [],
        published_at: mongoResult.publishedAt || null,
        created_at: mongoResult.createdAt || new Date().toISOString(),
        updated_at: mongoResult.updatedAt || new Date().toISOString()
      };
      
      if (DRY_RUN) {
        stats.final_results.migrated++;
        console.log(`   ✓ Final result for student`);
      } else {
        const { error } = await supabaseAdmin
          .from('final_results')
          .insert(resultData);
        
        if (error) {
          throw new Error(error.message);
        }
        
        stats.final_results.migrated++;
        console.log(`   ✓ Migrated: Final result`);
      }
      
    } catch (error) {
      stats.final_results.errors++;
      stats.final_results.errorDetails.push({
        mongoId: mongoResult._id.toString(),
        error: error.message
      });
      console.error(`   ✗ Error: ${error.message}`);
    }
  }
  
  if (stats.final_results.skipped > 0) {
    console.log(`   (${stats.final_results.skipped} final results already existed, skipped)`);
  }
  console.log(`\n   Summary: ${stats.final_results.migrated}/${stats.final_results.total} migrated, ${stats.final_results.skipped} skipped, ${stats.final_results.errors} errors\n`);
}

// ============================================================================
// STEP 5: Migrate Student Feedback
// ============================================================================
async function migrateStudentFeedback() {
  console.log('💬 STEP 5: Migrating student feedback...');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  
  const feedbacks = readBSONCollection('studentfeedbacks');
  stats.student_feedback.total = feedbacks.length;
  
  console.log(`   Found ${feedbacks.length} student feedbacks in MongoDB backup`);
  
  if (DRY_RUN) {
    console.log('   🔍 DRY RUN: Validating student feedbacks...\n');
  }
  
  for (const mongoFeedback of feedbacks) {
    try {
      const studentId = studentIdMap.get(mongoFeedback.studentId.toString());
      
      if (!studentId) {
        stats.student_feedback.orphaned.push({
          mongoId: mongoFeedback._id.toString(),
          studentId: mongoFeedback.studentId.toString(),
          reason: 'Student not found in migration map'
        });
        stats.student_feedback.errors++;
        continue;
      }
      
      // ========================================================================
      // SKIP IF ALREADY EXISTS
      // ========================================================================
      if (!DRY_RUN) {
        const { data: existing } = await supabaseAdmin
          .from('student_feedback')
          .select('id')
          .eq('student_id', studentId)
          .eq('department', mongoFeedback.department)
          .single();
        
        if (existing) {
          stats.student_feedback.skipped++;
          stats.student_feedback.migrated++;
          continue;
        }
      }
      
      // ========================================================================
      // VERIFIED FIELDS FROM PHASE 1 SQL - field is 'message' NOT 'comments'
      // ========================================================================
      const targetDept = mongoFeedback.department || mongoFeedback.targetDepartment;
      
      // Insert NULL when department is empty (matches original MongoDB optional field)
      // Do NOT infer/guess department - preserve data integrity
      const finalTargetDept = (!targetDept || targetDept === '') ? null : targetDept;
      
      const feedbackData = {
        student_id: studentId,
        target_department: finalTargetDept,  // Can be NULL (schema fixed to allow NULL)
        feedback_type: mongoFeedback.feedbackType || mongoFeedback.type || 'complaint',
        message: mongoFeedback.comments || mongoFeedback.message || '',
        submitted_at: mongoFeedback.submittedAt || mongoFeedback.createdAt || new Date().toISOString(),
        created_at: mongoFeedback.createdAt || new Date().toISOString(),
        updated_at: mongoFeedback.updatedAt || new Date().toISOString()
      };
      
      if (DRY_RUN) {
        stats.student_feedback.migrated++;
        console.log(`   ✓ Feedback: ${finalTargetDept || 'NULL'} - ${mongoFeedback.feedbackType || 'complaint'}`);
      } else {
        const { error } = await supabaseAdmin
          .from('student_feedback')
          .insert(feedbackData);
        
        if (error) {
          throw new Error(error.message);
        }
        
        stats.student_feedback.migrated++;
        console.log(`   ✓ Migrated: ${finalTargetDept || 'NULL'} feedback (${mongoFeedback.feedbackType || 'complaint'})`);
      }
      
    } catch (error) {
      stats.student_feedback.errors++;
      stats.student_feedback.errorDetails.push({
        mongoId: mongoFeedback._id.toString(),
        error: error.message
      });
      console.error(`   ✗ Error: ${error.message}`);
    }
  }
  
  if (stats.student_feedback.skipped > 0) {
    console.log(`   (${stats.student_feedback.skipped} feedbacks already existed, skipped)`);
  }
  console.log(`\n   Summary: ${stats.student_feedback.migrated}/${stats.student_feedback.total} migrated, ${stats.student_feedback.skipped} skipped, ${stats.student_feedback.errors} errors\n`);
}

// ============================================================================
// STEP 6: Migrate Messages (with sender_role derived from users table)
// ============================================================================
async function migrateMessages() {
  console.log('✉️  STEP 6: Migrating messages...');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  
  const messages = readBSONCollection('messages');
  stats.messages.total = messages.length;
  
  console.log(`   Found ${messages.length} messages in MongoDB backup`);
  
  if (DRY_RUN) {
    console.log('   🔍 DRY RUN: Validating messages...\n');
  }
  
  // Build a reverse lookup map: Supabase UUID → user role
  // This is needed because MongoDB messages have NO sender_role field
  const userRoleMap = new Map();
  
  if (!DRY_RUN) {
    // Fetch all users from Supabase to build role map
    const { data: allUsers, error: usersError } = await supabaseAdmin
      .from('users')
      .select('id, role');
    
    if (usersError) {
      console.error(`   ✗ Failed to fetch users for role mapping: ${usersError.message}`);
      return;
    }
    
    allUsers.forEach(user => {
      userRoleMap.set(user.id, user.role);
    });
    
    console.log(`   Loaded ${userRoleMap.size} user roles for sender_role derivation\n`);
  }
  
  for (const mongoMessage of messages) {
    try {
      const senderId = userIdMap.get(mongoMessage.senderId.toString());
      const receiverId = userIdMap.get(mongoMessage.receiverId.toString());
      
      if (!senderId) {
        stats.messages.orphaned.push({
          mongoId: mongoMessage._id.toString(),
          senderId: mongoMessage.senderId.toString(),
          reason: 'Sender not found in migration map'
        });
        stats.messages.errors++;
        continue;
      }
      
      if (!receiverId) {
        stats.messages.orphaned.push({
          mongoId: mongoMessage._id.toString(),
          receiverId: mongoMessage.receiverId.toString(),
          reason: 'Receiver not found in migration map'
        });
        stats.messages.errors++;
        continue;
      }
      
      // ========================================================================
      // DERIVE sender_role FROM USERS TABLE (NOT IN MONGODB MESSAGE)
      // ========================================================================
      let senderRole;
      
      if (DRY_RUN) {
        senderRole = 'student'; // Placeholder for dry-run
      } else {
        senderRole = userRoleMap.get(senderId);
        
        if (!senderRole) {
          throw new Error(`Could not determine sender_role for senderId ${senderId}`);
        }
      }
      
      // ========================================================================
      // SKIP IF ALREADY EXISTS
      // ========================================================================
      if (!DRY_RUN) {
        const { data: existing } = await supabaseAdmin
          .from('messages')
          .select('id')
          .eq('sender_id', senderId)
          .eq('receiver_id', receiverId)
          .eq('created_at', mongoMessage.createdAt || new Date().toISOString())
          .single();
        
        if (existing) {
          stats.messages.skipped++;
          stats.messages.migrated++;
          continue;
        }
      }
      
      // ========================================================================
      // VERIFIED FIELDS: Use 'message' NOT 'body', include sender_role
      // ========================================================================
      const messageData = {
        sender_id: senderId,
        receiver_id: receiverId,
        sender_role: senderRole,
        message: mongoMessage.body, // MongoDB field is 'body', Supabase field is 'message'
        is_read: mongoMessage.isRead || false,
        created_at: mongoMessage.createdAt || new Date().toISOString(),
        updated_at: mongoMessage.updatedAt || new Date().toISOString()
      };
      
      if (DRY_RUN) {
        stats.messages.migrated++;
        console.log(`   ✓ Message: ${mongoMessage.body?.substring(0, 30) || '(empty)'}...`);
      } else {
        const { error } = await supabaseAdmin
          .from('messages')
          .insert(messageData);
        
        if (error) {
          throw new Error(error.message);
        }
        
        stats.messages.migrated++;
        console.log(`   ✓ Migrated: Message from ${senderRole}`);
      }
      
    } catch (error) {
      stats.messages.errors++;
      stats.messages.errorDetails.push({
        mongoId: mongoMessage._id.toString(),
        error: error.message
      });
      console.error(`   ✗ Error: ${error.message}`);
    }
  }
  
  if (stats.messages.skipped > 0) {
    console.log(`   (${stats.messages.skipped} messages already existed, skipped)`);
  }
  console.log(`\n   Summary: ${stats.messages.migrated}/${stats.messages.total} migrated, ${stats.messages.skipped} skipped, ${stats.messages.errors} errors\n`);
}

// ============================================================================
// STEP 7: Migrate Notifications
// ============================================================================
async function migrateNotifications() {
  console.log('🔔 STEP 7: Migrating notifications...');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  
  const notifications = readBSONCollection('notifications');
  stats.notifications.total = notifications.length;
  
  console.log(`   Found ${notifications.length} notifications in MongoDB backup`);
  
  if (DRY_RUN) {
    console.log('   🔍 DRY RUN: Validating notifications...\n');
  }
  
  for (const mongoNotif of notifications) {
    try {
      const userId = userIdMap.get(mongoNotif.userId.toString());
      
      if (!userId) {
        stats.notifications.orphaned.push({
          mongoId: mongoNotif._id.toString(),
          userId: mongoNotif.userId.toString(),
          reason: 'User not found in migration map'
        });
        stats.notifications.errors++;
        continue;
      }
      
      // ========================================================================
      // SKIP IF ALREADY EXISTS (13 notifications already migrated)
      // Use unique combo: user_id + title + created_at
      // ========================================================================
      if (!DRY_RUN) {
        const { data: existing } = await supabaseAdmin
          .from('notifications')
          .select('id')
          .eq('user_id', userId)
          .eq('title', mongoNotif.title)
          .eq('created_at', mongoNotif.createdAt || new Date().toISOString())
          .single();
        
        if (existing) {
          stats.notifications.skipped++;
          stats.notifications.migrated++;
          continue;
        }
      }
      
      // ========================================================================
      // VERIFIED FIELDS FROM PHASE 1 SQL - NO 'updated_at' column
      // ========================================================================
      const notificationData = {
        user_id: userId,
        title: mongoNotif.title,
        message: mongoNotif.message,
        type: mongoNotif.type || 'info',
        link: mongoNotif.link || null,
        is_read: mongoNotif.isRead || false,
        created_at: mongoNotif.createdAt || new Date().toISOString()
      };
      
      if (DRY_RUN) {
        stats.notifications.migrated++;
        console.log(`   ✓ Notification: ${mongoNotif.title}`);
      } else {
        const { error } = await supabaseAdmin
          .from('notifications')
          .insert(notificationData);
        
        if (error) {
          throw new Error(error.message);
        }
        
        stats.notifications.migrated++;
        console.log(`   ✓ Migrated: ${mongoNotif.title}`);
      }
      
    } catch (error) {
      stats.notifications.errors++;
      stats.notifications.errorDetails.push({
        mongoId: mongoNotif._id.toString(),
        error: error.message
      });
      console.error(`   ✗ Error: ${error.message}`);
    }
  }
  
  if (stats.notifications.skipped > 0) {
    console.log(`   (${stats.notifications.skipped} notifications already existed, skipped)`);
  }
  console.log(`\n   Summary: ${stats.notifications.migrated}/${stats.notifications.total} migrated, ${stats.notifications.skipped} skipped, ${stats.notifications.errors} errors\n`);
}

// ============================================================================
// STEP 8: Migrate Journal Entries
// ============================================================================
async function migrateJournalEntries() {
  console.log('📔 STEP 8: Migrating journal entries...');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  
  const journals = readBSONCollection('journals');
  stats.journal_entries.total = journals.length;
  
  console.log(`   Found ${journals.length} journal entries in MongoDB backup`);
  
  if (DRY_RUN) {
    console.log('   🔍 DRY RUN: Validating journal entries...\n');
  }
  
  for (const mongoJournal of journals) {
    try {
      const studentId = studentIdMap.get(mongoJournal.studentId.toString());
      
      if (!studentId) {
        stats.journal_entries.orphaned.push({
          mongoId: mongoJournal._id.toString(),
          studentId: mongoJournal.studentId.toString(),
          reason: 'Student not found in migration map'
        });
        stats.journal_entries.errors++;
        continue;
      }
      
      // ========================================================================
      // SKIP IF ALREADY EXISTS
      // ========================================================================
      if (!DRY_RUN) {
        const { data: existing } = await supabaseAdmin
          .from('journal_entries')
          .select('id')
          .eq('student_id', studentId)
          .eq('entry_date', mongoJournal.entryDate?.split('T')[0] || new Date().toISOString().split('T')[0])
          .eq('title', mongoJournal.title)
          .single();
        
        if (existing) {
          stats.journal_entries.skipped++;
          stats.journal_entries.migrated++;
          continue;
        }
      }
      
      // ========================================================================
      // Transform entry_date to DATE type (YYYY-MM-DD format, no time)
      // ========================================================================
      let entryDate;
      if (mongoJournal.entryDate) {
        entryDate = mongoJournal.entryDate.split('T')[0]; // Extract YYYY-MM-DD only
      } else {
        entryDate = new Date().toISOString().split('T')[0];
      }
      
      const journalData = {
        student_id: studentId,
        title: mongoJournal.title,
        content: mongoJournal.content,
        department: mongoJournal.department,
        mood: mongoJournal.mood || null,
        entry_date: entryDate,
        created_at: mongoJournal.createdAt || new Date().toISOString(),
        updated_at: mongoJournal.updatedAt || new Date().toISOString()
      };
      
      if (DRY_RUN) {
        stats.journal_entries.migrated++;
        console.log(`   ✓ Journal: ${mongoJournal.title} (${entryDate})`);
      } else {
        const { error } = await supabaseAdmin
          .from('journal_entries')
          .insert(journalData);
        
        if (error) {
          throw new Error(error.message);
        }
        
        stats.journal_entries.migrated++;
        console.log(`   ✓ Migrated: ${mongoJournal.title}`);
      }
      
    } catch (error) {
      stats.journal_entries.errors++;
      stats.journal_entries.errorDetails.push({
        mongoId: mongoJournal._id.toString(),
        error: error.message
      });
      console.error(`   ✗ Error: ${error.message}`);
    }
  }
  
  if (stats.journal_entries.skipped > 0) {
    console.log(`   (${stats.journal_entries.skipped} journal entries already existed, skipped)`);
  }
  console.log(`\n   Summary: ${stats.journal_entries.migrated}/${stats.journal_entries.total} migrated, ${stats.journal_entries.skipped} skipped, ${stats.journal_entries.errors} errors\n`);
}

// ============================================================================
// MAIN MIGRATION RUNNER
// ============================================================================
async function main() {
  console.log('\n');
  console.log('╔════════════════════════════════════════════════════════════════════╗');
  console.log('║         SUPABASE DATA MIGRATION - CORRECTED VERSION                ║');
  console.log('╚════════════════════════════════════════════════════════════════════╝');
  console.log('');
  console.log(`Mode: ${DRY_RUN ? '🔍 DRY RUN (no changes will be made)' : '🚀 LIVE MIGRATION'}`);
  console.log(`Started: ${new Date().toISOString()}`);
  console.log('');
  
  if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
    console.error('❌ Missing Supabase credentials in .env file');
    process.exit(1);
  }
  
  try {
    // Execute all migrations in sequence
    await migrateUsers();
    await migrateStudents();
    await migrateSupervisorScores();
    await migrateFinalResults();
    await migrateStudentFeedback();
    await migrateMessages();
    await migrateNotifications();
    await migrateJournalEntries();
    
    // ========================================================================
    // SAVE LEGACY SCORE BACKFILL LOG
    // ========================================================================
    if (legacyBackfillLog.total_backfilled > 0) {
      const logPath = join(__dirname, 'legacy-score-backfill-log.json');
      fs.writeFileSync(logPath, JSON.stringify(legacyBackfillLog, null, 2));
      console.log(`\n📝 Legacy score backfill log saved: ${logPath}`);
    }
    
    // ========================================================================
    // FINAL SUMMARY
    // ========================================================================
    console.log('');
    console.log('╔════════════════════════════════════════════════════════════════════╗');
    console.log('║                      MIGRATION SUMMARY                             ║');
    console.log('╚════════════════════════════════════════════════════════════════════╝');
    console.log('');
    
    const tables = [
      'users',
      'students',
      'supervisor_scores',
      'final_results',
      'student_feedback',
      'messages',
      'notifications',
      'journal_entries'
    ];
    
    let totalMigrated = 0;
    let totalSkipped = 0;
    let totalErrors = 0;
    let totalOrphaned = 0;
    
    tables.forEach(table => {
      const s = stats[table];
      totalMigrated += s.migrated;
      totalSkipped += s.skipped;
      totalErrors += s.errors;
      totalOrphaned += (s.orphaned?.length || 0);
      
      const statusIcon = s.errors === 0 ? '✅' : '⚠️';
      console.log(`${statusIcon} ${table.padEnd(20)} ${s.migrated}/${s.total} migrated, ${s.skipped} skipped, ${s.errors} errors`);
      
      if (s.orphaned && s.orphaned.length > 0) {
        console.log(`   └─ ${s.orphaned.length} orphaned records (missing parent references)`);
      }
      
      if (s.legacyBackfilled && s.legacyBackfilled.length > 0) {
        console.log(`   └─ ${s.legacyBackfilled.length} legacy scores backfilled`);
      }
    });
    
    console.log('');
    console.log(`TOTALS: ${totalMigrated} migrated, ${totalSkipped} skipped, ${totalErrors} errors, ${totalOrphaned} orphaned`);
    console.log('');
    
    if (DRY_RUN) {
      console.log('🔍 This was a DRY RUN - no actual changes were made.');
      console.log('   Review the output above, then run without --dry-run to execute live migration.');
    } else {
      console.log('✅ LIVE MIGRATION COMPLETED');
      console.log('');
      console.log('NEXT STEPS:');
      console.log('1. Verify data in Supabase dashboard');
      console.log('2. Test authentication with migrated user credentials');
      console.log('3. Review any error details above');
    }
    
    console.log('');
    console.log(`Finished: ${new Date().toISOString()}`);
    console.log('');
    
    // ========================================================================
    // SHOW ERROR DETAILS IF ANY
    // ========================================================================
    if (totalErrors > 0) {
      console.log('╔════════════════════════════════════════════════════════════════════╗');
      console.log('║                        ERROR DETAILS                               ║');
      console.log('╚════════════════════════════════════════════════════════════════════╝');
      console.log('');
      
      tables.forEach(table => {
        const s = stats[table];
        if (s.errorDetails && s.errorDetails.length > 0) {
          console.log(`${table}:`);
          s.errorDetails.forEach(err => {
            console.log(`  - ${JSON.stringify(err)}`);
          });
          console.log('');
        }
      });
    }
    
  } catch (error) {
    console.error('');
    console.error('❌ FATAL ERROR:');
    console.error(error);
    console.error('');
    process.exit(1);
  }
}

// ============================================================================
// RUN MIGRATION
// ============================================================================
main();
