// ============================================================================
// PHASE 3: DATA MIGRATION FROM MONGODB TO SUPABASE
// ============================================================================
// This script migrates data from MongoDB backup to Supabase
// Usage: node 001_migrate_data.js [--dry-run]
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
const DRY_RUN = process.argv.includes('--dry-run');

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

// ============================================================================
// Statistics Tracking
// ============================================================================
const stats = {
  users: { total: 0, migrated: 0, errors: 0, errorDetails: [] },
  students: { total: 0, migrated: 0, errors: 0, errorDetails: [], orphaned: [] },
  supervisor_scores: { total: 0, migrated: 0, errors: 0, errorDetails: [], orphaned: [], legacyBackfilled: [] },
  final_results: { total: 0, migrated: 0, errors: 0, errorDetails: [], orphaned: [] },
  student_feedback: { total: 0, migrated: 0, errors: 0, errorDetails: [], orphaned: [] },
  messages: { total: 0, migrated: 0, errors: 0, errorDetails: [], orphaned: [] },
  notifications: { total: 0, migrated: 0, errors: 0, errorDetails: [], orphaned: [] },
  journal_entries: { total: 0, migrated: 0, errors: 0, errorDetails: [], orphaned: [] }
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
      // Generate random temp password for auth.users creation
      const tempPassword = Math.random().toString(36).slice(-16);
      
      if (DRY_RUN) {
        // In dry-run, just validate structure
        const passwordHash = mongoUser.passwordHash || mongoUser.password;
        console.log(`   ✓ ${mongoUser.email} (${mongoUser.role})`);
        console.log(`      - Bcrypt hash: ${passwordHash?.substring(0, 20) || 'MISSING'}...`);
        console.log(`      - Notifications: ${JSON.stringify(transformNotifications(mongoUser.notifications))}`);
        
        // Generate a fake UUID for dry-run mapping
        const fakeUUID = `dry-run-${mongoUser._id.toString()}`;
        userIdMap.set(mongoUser._id.toString(), fakeUUID);
        stats.users.migrated++;
      } else {
        // Real migration: Get the password hash from correct field
        const passwordHash = mongoUser.passwordHash || mongoUser.password;
        
        if (!passwordHash) {
          throw new Error(`No password hash found for user ${mongoUser.email}`);
        }
        
        // Real migration: Create auth.users entry
        const { data: authUser, error: authError } = await supabase.auth.admin.createUser({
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
        
        // Update password hash via SQL function
        const { error: pwdError } = await supabase.rpc('update_auth_password', {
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
        password_hash: mongoUser.passwordHash || mongoUser.password, // Try passwordHash first (actual field), fallback to password (schema field)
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
        
        const { error: insertError } = await supabase
          .from('users')
          .insert(publicUserData);
        
        if (insertError) {
          throw new Error(`Public user insert failed: ${insertError.message}`);
        }
        
        // Store mapping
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
  
  console.log(`\n   Summary: ${stats.users.migrated}/${stats.users.total} migrated, ${stats.users.errors} errors\n`);
}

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
    console.log('   🔍 DRY RUN: Validating students and foreign keys...\n');
  }
  
  for (const mongoStudent of students) {
    try {
      // Map user_id (field is 'userId' in MongoDB, not 'user')
      const userId = userIdMap.get(mongoStudent.userId?.toString());
      if (!userId) {
        stats.students.orphaned.push({
          studentId: mongoStudent._id.toString(),
          reason: `user_id ${mongoStudent.userId} not found in users`
        });
        throw new Error(`Orphaned: user_id ${mongoStudent.userId} not found`);
      }
      
      // Map college_manager_id (optional)
      let collegeManagerId = null;
      if (mongoStudent.collegeManagerId) {
        collegeManagerId = userIdMap.get(mongoStudent.collegeManagerId.toString());
        if (!collegeManagerId) {
          console.warn(`   ⚠️ Warning: college_manager_id ${mongoStudent.collegeManagerId} not found for student ${userId}`);
        }
      }
      
      if (DRY_RUN) {
        // Generate fake UUID for mapping
        const fakeUUID = `dry-run-student-${mongoStudent._id.toString()}`;
        studentIdMap.set(mongoStudent._id.toString(), fakeUUID);
        
        console.log(`   ✓ Student ${mongoStudent.universityName || 'Unknown'}`);
        console.log(`      - userId: ${mongoStudent.userId} → ${userId} ✓`);
        if (collegeManagerId) {
          console.log(`      - college_manager_id: ${mongoStudent.collegeManagerId} → ${collegeManagerId} ✓`);
        }
        console.log(`      - status: ${mongoStudent.status}`);
        console.log(`      - department_rotation: ${mongoStudent.departmentRotationOrder?.length || 0} departments`);
        
        stats.students.migrated++;
      } else {
        // Real migration
        const studentData = {
          user_id: userId,
          full_name: mongoStudent.fullName,
          email: mongoStudent.email,
          phone: mongoStudent.phone || null,
          status: mongoStudent.status || 'pending',
          department: mongoStudent.department || null,
          department_rotation_order: mongoStudent.departmentRotationOrder || [],
          completed_departments: mongoStudent.completedDepartments || [],
          start_date: mongoStudent.startDate || null,
          end_date: mongoStudent.endDate || null,
          current_supervisor: mongoStudent.currentSupervisor || null,
          university: mongoStudent.university || null,
          gpa: mongoStudent.gpa || null,
          emergency_contact: mongoStudent.emergencyContact || null,
          emergency_phone: mongoStudent.emergencyPhone || null,
          college_name: mongoStudent.collegeName || null,
          college_manager_id: collegeManagerId,
          result_published_by_college: mongoStudent.resultPublishedByCollege || false,
          college_published_at: mongoStudent.collegePublishedAt || null,
          created_at: mongoStudent.createdAt || new Date().toISOString(),
          updated_at: mongoStudent.updatedAt || new Date().toISOString()
        };
        
        const { data, error } = await supabase
          .from('students')
          .insert(studentData)
          .select('id')
          .single();
        
        if (error) {
          throw new Error(`Student insert failed: ${error.message}`);
        }
        
        studentIdMap.set(mongoStudent._id.toString(), data.id);
        stats.students.migrated++;
        
        console.log(`   ✓ Migrated: ${mongoStudent.fullName} → ${data.id}`);
      }
      
    } catch (error) {
      stats.students.errors++;
      stats.students.errorDetails.push({
        studentName: mongoStudent.fullName,
        error: error.message
      });
      console.error(`   ✗ Error: ${mongoStudent.fullName} - ${error.message}`);
    }
  }
  
  console.log(`\n   Summary: ${stats.students.migrated}/${stats.students.total} migrated, ${stats.students.errors} errors, ${stats.students.orphaned.length} orphaned\n`);
}

// ============================================================================
// STEP 3: Migrate Supervisor Scores
// ============================================================================
async function migrateSupervisorScores() {
  console.log('📊 STEP 3: Migrating supervisor scores...');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  
  const scores = readBSONCollection('supervisorscores');
  stats.supervisor_scores.total = scores.length;
  
  console.log(`   Found ${scores.length} supervisor scores in MongoDB backup`);
  
  if (scores.length === 0) {
    console.log('   ℹ️ No scores to migrate\n');
    return;
  }
  
  for (const mongoScore of scores) {
    try {
      const studentId = studentIdMap.get(mongoScore.studentId?.toString());
      const supervisorId = userIdMap.get(mongoScore.supervisorId?.toString());
      
      if (!studentId) {
        stats.supervisor_scores.orphaned.push({
          scoreId: mongoScore._id.toString(),
          reason: `student_id ${mongoScore.studentId} not found`
        });
        throw new Error(`Orphaned: student_id ${mongoScore.studentId} not found`);
      }
      
      if (!supervisorId) {
        stats.supervisor_scores.orphaned.push({
          scoreId: mongoScore._id.toString(),
          reason: `supervisor_id ${mongoScore.supervisorId} not found`
        });
        throw new Error(`Orphaned: supervisor_id ${mongoScore.supervisorId} not found`);
      }
      
      // ========================================================================
      // CRITICAL: Handle legacy single-score format (Option A)
      // ========================================================================
      // Old MongoDB records only have 'score' field without sub-scores
      // New records have technicalSkills, communication, teamwork, professionalism
      // 
      // For old records: Set all 4 sub-scores equal to historical score
      // This allows trigger to recalculate correctly: (89+89+89+89)/4 = 89.0
      // ========================================================================
      
      let technical_skills, communication, teamwork, professionalism;
      let feedback = mongoScore.comments || null;
      let isLegacyBackfill = false;
      
      if (mongoScore.technicalSkills === undefined || 
          mongoScore.communication === undefined || 
          mongoScore.teamwork === undefined || 
          mongoScore.professionalism === undefined) {
        // Legacy format: Only has overall score, missing sub-scores
        isLegacyBackfill = true;
        const historicalScore = Math.round(mongoScore.score || 0);
        
        technical_skills = historicalScore;
        communication = historicalScore;
        teamwork = historicalScore;
        professionalism = historicalScore;
        
        // Append migration note to feedback
        const migrationNote = '[Migrated from legacy single-score format — sub-scores are estimated, not independently graded]';
        feedback = feedback ? `${feedback}\n\n${migrationNote}` : migrationNote;
        
        // Log this backfill for permanent record
        stats.supervisor_scores.legacyBackfilled.push({
          mongoId: mongoScore._id.toString(),
          studentId: studentId,
          supervisorId: supervisorId,
          department: mongoScore.department,
          originalScore: mongoScore.score,
          backfilledSubScores: {
            technical_skills: historicalScore,
            communication: historicalScore,
            teamwork: historicalScore,
            professionalism: historicalScore
          },
          migratedAt: new Date().toISOString()
        });
        
        if (DRY_RUN) {
          console.log(`   ⚠️ LEGACY BACKFILL: Score ${mongoScore.score} → all sub-scores set to ${historicalScore}`);
        }
      } else {
        // New format: Has all 4 sub-scores
        technical_skills = mongoScore.technicalSkills;
        communication = mongoScore.communication;
        teamwork = mongoScore.teamwork;
        professionalism = mongoScore.professionalism;
      }
      
      if (DRY_RUN) {
        console.log(`   ✓ Score for student ${studentId} by ${supervisorId}`);
        console.log(`      - technical_skills: ${technical_skills}`);
        console.log(`      - communication: ${communication}`);
        console.log(`      - teamwork: ${teamwork}`);
        console.log(`      - professionalism: ${professionalism}`);
        console.log(`      - calculated_score: ${(technical_skills + communication + teamwork + professionalism) / 4}`);
        if (isLegacyBackfill) {
          console.log(`      - ⚠️ LEGACY BACKFILL (original score: ${mongoScore.score})`);
        }
        
        stats.supervisor_scores.migrated++;
      } else {
        const scoreData = {
          student_id: studentId,
          supervisor_id: supervisorId,
          department: mongoScore.department,
          technical_skills: technical_skills,
          communication: communication,
          teamwork: teamwork,
          professionalism: professionalism,
          feedback: feedback,
          submitted_at: mongoScore.submittedAt || mongoScore.createdAt || new Date().toISOString(),
          created_at: mongoScore.createdAt || new Date().toISOString(),
          updated_at: mongoScore.updatedAt || new Date().toISOString()
        };
        
        const { error } = await supabase
          .from('supervisor_scores')
          .insert(scoreData);
        
        if (error) {
          throw new Error(`Supervisor score insert failed: ${error.message}`);
        }
        
        stats.supervisor_scores.migrated++;
        const backfillTag = isLegacyBackfill ? ' [LEGACY BACKFILL]' : '';
        console.log(`   ✓ Migrated: Score for student ${studentId}${backfillTag}`);
      }
      
    } catch (error) {
      stats.supervisor_scores.errors++;
      stats.supervisor_scores.errorDetails.push({
        scoreId: mongoScore._id?.toString(),
        error: error.message
      });
      console.error(`   ✗ Error: ${error.message}`);
    }
  }
  
  console.log(`\n   Summary: ${stats.supervisor_scores.migrated}/${stats.supervisor_scores.total} migrated, ${stats.supervisor_scores.errors} errors, ${stats.supervisor_scores.orphaned.length} orphaned\n`);
}

// ============================================================================
// STEP 4-8: Migrate remaining tables
// (Abbreviated for space - following same pattern)
// ============================================================================

// ============================================================================
// STEP 4: Migrate Final Results
// ============================================================================
async function migrateFinalResults() {
  console.log('🏆 STEP 4: Migrating final results...');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  
  const results = readBSONCollection('finalresults');
  stats.final_results.total = results.length;
  
  console.log(`   Found ${results.length} final results in MongoDB backup`);
  
  if (results.length === 0) {
    console.log('   ℹ️ No final results to migrate\n');
    return;
  }
  
  for (const mongoResult of results) {
    try {
      const studentId = studentIdMap.get(mongoResult.studentId?.toString());
      
      if (!studentId) {
        stats.final_results.orphaned.push({
          resultId: mongoResult._id.toString(),
          reason: `student_id ${mongoResult.studentId} not found`
        });
        throw new Error(`Orphaned: student_id ${mongoResult.studentId} not found`);
      }
      
      if (DRY_RUN) {
        console.log(`   ✓ Final result for student ${studentId}`);
        console.log(`      - average_score: ${mongoResult.averageScore || 0}`);
        console.log(`      - certificate_generated: ${mongoResult.certificateGenerated || false}`);
        
        stats.final_results.migrated++;
      } else {
        const resultData = {
          student_id: studentId,
          scores: mongoResult.scores || {},
          total_score: mongoResult.totalScore || 0,
          average_score: mongoResult.averageScore || 0,
          certificate_path: mongoResult.certificatePath || null,
          certificate_generated: mongoResult.certificateGenerated || false,
          department_feedback: mongoResult.departmentFeedback || [],
          badges: mongoResult.badges || [],
          published_at: mongoResult.publishedAt || null,
          created_at: mongoResult.createdAt || new Date().toISOString(),
          updated_at: mongoResult.updatedAt || new Date().toISOString()
        };
        
        const { error } = await supabase
          .from('final_results')
          .insert(resultData);
        
        if (error) {
          throw new Error(`Final result insert failed: ${error.message}`);
        }
        
        stats.final_results.migrated++;
        console.log(`   ✓ Migrated: Final result for student ${studentId}`);
      }
      
    } catch (error) {
      stats.final_results.errors++;
      stats.final_results.errorDetails.push({
        resultId: mongoResult._id?.toString(),
        error: error.message
      });
      console.error(`   ✗ Error: ${error.message}`);
    }
  }
  
  console.log(`\n   Summary: ${stats.final_results.migrated}/${stats.final_results.total} migrated, ${stats.final_results.errors} errors, ${stats.final_results.orphaned.length} orphaned\n`);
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
  
  if (feedbacks.length === 0) {
    console.log('   ℹ️ No feedback to migrate\n');
    return;
  }
  
  for (const mongoFeedback of feedbacks) {
    try {
      const studentId = studentIdMap.get(mongoFeedback.studentId?.toString());
      
      if (!studentId) {
        stats.student_feedback.orphaned.push({
          feedbackId: mongoFeedback._id.toString(),
          reason: `student_id ${mongoFeedback.studentId} not found`
        });
        throw new Error(`Orphaned: student_id ${mongoFeedback.studentId} not found`);
      }
      
      if (DRY_RUN) {
        console.log(`   ✓ Feedback from student ${studentId}`);
        console.log(`      - type: ${mongoFeedback.feedbackType}`);
        console.log(`      - target: ${mongoFeedback.targetDepartment}`);
        
        stats.student_feedback.migrated++;
      } else {
        const feedbackData = {
          student_id: studentId,
          feedback_type: mongoFeedback.feedbackType,
          target_department: mongoFeedback.targetDepartment || null,
          message: mongoFeedback.message,
          created_at: mongoFeedback.createdAt || new Date().toISOString(),
          updated_at: mongoFeedback.updatedAt || new Date().toISOString()
        };
        
        const { error } = await supabase
          .from('student_feedback')
          .insert(feedbackData);
        
        if (error) {
          throw new Error(`Student feedback insert failed: ${error.message}`);
        }
        
        stats.student_feedback.migrated++;
        console.log(`   ✓ Migrated: Feedback from student ${studentId}`);
      }
      
    } catch (error) {
      stats.student_feedback.errors++;
      stats.student_feedback.errorDetails.push({
        feedbackId: mongoFeedback._id?.toString(),
        error: error.message
      });
      console.error(`   ✗ Error: ${error.message}`);
    }
  }
  
  console.log(`\n   Summary: ${stats.student_feedback.migrated}/${stats.student_feedback.total} migrated, ${stats.student_feedback.errors} errors, ${stats.student_feedback.orphaned.length} orphaned\n`);
}

// ============================================================================
// STEP 6: Migrate Messages
// ============================================================================
async function migrateMessages() {
  console.log('✉️ STEP 6: Migrating messages...');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  
  const messages = readBSONCollection('messages');
  stats.messages.total = messages.length;
  
  console.log(`   Found ${messages.length} messages in MongoDB backup`);
  
  if (messages.length === 0) {
    console.log('   ℹ️ No messages to migrate\n');
    return;
  }
  
  for (const mongoMessage of messages) {
    try {
      const senderId = userIdMap.get(mongoMessage.senderId?.toString());
      const receiverId = userIdMap.get(mongoMessage.receiverId?.toString());
      
      if (!senderId) {
        stats.messages.orphaned.push({
          messageId: mongoMessage._id.toString(),
          reason: `sender_id ${mongoMessage.senderId} not found`
        });
        throw new Error(`Orphaned: sender_id ${mongoMessage.senderId} not found`);
      }
      
      if (!receiverId) {
        stats.messages.orphaned.push({
          messageId: mongoMessage._id.toString(),
          reason: `receiver_id ${mongoMessage.receiverId} not found`
        });
        throw new Error(`Orphaned: receiver_id ${mongoMessage.receiverId} not found`);
      }
      
      if (DRY_RUN) {
        console.log(`   ✓ Message from ${senderId} to ${receiverId}`);
        console.log(`      - read: ${mongoMessage.isRead}`);
        
        stats.messages.migrated++;
      } else {
        const messageData = {
          sender_id: senderId,
          receiver_id: receiverId,
          body: mongoMessage.body,
          is_read: mongoMessage.isRead || false,
          created_at: mongoMessage.createdAt || new Date().toISOString(),
          updated_at: mongoMessage.updatedAt || new Date().toISOString()
        };
        
        const { error } = await supabase
          .from('messages')
          .insert(messageData);
        
        if (error) {
          throw new Error(`Message insert failed: ${error.message}`);
        }
        
        stats.messages.migrated++;
        console.log(`   ✓ Migrated: Message ${senderId} → ${receiverId}`);
      }
      
    } catch (error) {
      stats.messages.errors++;
      stats.messages.errorDetails.push({
        messageId: mongoMessage._id?.toString(),
        error: error.message
      });
      console.error(`   ✗ Error: ${error.message}`);
    }
  }
  
  console.log(`\n   Summary: ${stats.messages.migrated}/${stats.messages.total} migrated, ${stats.messages.errors} errors, ${stats.messages.orphaned.length} orphaned\n`);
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
  
  if (notifications.length === 0) {
    console.log('   ℹ️ No notifications to migrate\n');
    return;
  }
  
  for (const mongoNotif of notifications) {
    try {
      const userId = userIdMap.get(mongoNotif.userId?.toString());
      
      if (!userId) {
        stats.notifications.orphaned.push({
          notificationId: mongoNotif._id.toString(),
          reason: `user_id ${mongoNotif.userId} not found`
        });
        throw new Error(`Orphaned: user_id ${mongoNotif.userId} not found`);
      }
      
      if (DRY_RUN) {
        console.log(`   ✓ Notification for user ${userId}`);
        console.log(`      - type: ${mongoNotif.type}`);
        console.log(`      - title: ${mongoNotif.title}`);
        
        stats.notifications.migrated++;
      } else {
        const notifData = {
          user_id: userId,
          type: mongoNotif.type,
          title: mongoNotif.title,
          message: mongoNotif.message,
          link: mongoNotif.link || null,
          is_read: mongoNotif.isRead || false,
          created_at: mongoNotif.createdAt || new Date().toISOString()
        };
        
        const { error } = await supabase
          .from('notifications')
          .insert(notifData);
        
        if (error) {
          throw new Error(`Notification insert failed: ${error.message}`);
        }
        
        stats.notifications.migrated++;
        console.log(`   ✓ Migrated: Notification for user ${userId}`);
      }
      
    } catch (error) {
      stats.notifications.errors++;
      stats.notifications.errorDetails.push({
        notificationId: mongoNotif._id?.toString(),
        error: error.message
      });
      console.error(`   ✗ Error: ${error.message}`);
    }
  }
  
  console.log(`\n   Summary: ${stats.notifications.migrated}/${stats.notifications.total} migrated, ${stats.notifications.errors} errors, ${stats.notifications.orphaned.length} orphaned\n`);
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
  
  if (journals.length === 0) {
    console.log('   ℹ️ No journal entries to migrate\n');
    return;
  }
  
  for (const mongoJournal of journals) {
    try {
      const studentId = studentIdMap.get(mongoJournal.studentId?.toString());
      
      if (!studentId) {
        stats.journal_entries.orphaned.push({
          journalId: mongoJournal._id.toString(),
          reason: `student_id ${mongoJournal.studentId} not found`
        });
        throw new Error(`Orphaned: student_id ${mongoJournal.studentId} not found`);
      }
      
      // Transform date string to proper DATE type
      const entryDate = mongoJournal.date ? new Date(mongoJournal.date).toISOString().split('T')[0] : new Date().toISOString().split('T')[0];
      
      if (DRY_RUN) {
        console.log(`   ✓ Journal entry for student ${studentId}`);
        console.log(`      - date: ${entryDate}`);
        console.log(`      - department: ${mongoJournal.department}`);
        console.log(`      - mood: ${mongoJournal.mood}`);
        
        stats.journal_entries.migrated++;
      } else {
        const journalData = {
          student_id: studentId,
          entry_date: entryDate,
          title: mongoJournal.title,
          content: mongoJournal.content,
          department: mongoJournal.department || null,
          mood: mongoJournal.mood || null,
          created_at: mongoJournal.createdAt || new Date().toISOString()
        };
        
        const { error } = await supabase
          .from('journal_entries')
          .insert(journalData);
        
        if (error) {
          throw new Error(`Journal entry insert failed: ${error.message}`);
        }
        
        stats.journal_entries.migrated++;
        console.log(`   ✓ Migrated: Journal entry for student ${studentId}`);
      }
      
    } catch (error) {
      stats.journal_entries.errors++;
      stats.journal_entries.errorDetails.push({
        journalId: mongoJournal._id?.toString(),
        error: error.message
      });
      console.error(`   ✗ Error: ${error.message}`);
    }
  }
  
  console.log(`\n   Summary: ${stats.journal_entries.migrated}/${stats.journal_entries.total} migrated, ${stats.journal_entries.errors} errors, ${stats.journal_entries.orphaned.length} orphaned\n`);
}

// ============================================================================
// Main Execution
// ============================================================================
async function main() {
  const mode = DRY_RUN ? '🔍 DRY RUN MODE' : '🚀 LIVE MIGRATION';
  
  console.log('╔════════════════════════════════════════════════════════════════╗');
  console.log('║  PHASE 3: MONGODB → SUPABASE DATA MIGRATION                   ║');
  console.log(`║  Mode: ${mode.padEnd(55)} ║`);
  console.log('╚════════════════════════════════════════════════════════════════╝');
  console.log('');
  
  try {
    await migrateUsers();
    await migrateStudents();
    await migrateSupervisorScores();
    await migrateFinalResults();
    await migrateStudentFeedback();
    await migrateMessages();
    await migrateNotifications();
    await migrateJournalEntries();
    
    // Final summary
    console.log('╔════════════════════════════════════════════════════════════════╗');
    console.log('║  MIGRATION SUMMARY                                            ║');
    console.log('╚════════════════════════════════════════════════════════════════╝');
    console.log('');
    
    let totalMigrated = 0;
    let totalErrors = 0;
    let totalOrphaned = 0;
    
    for (const [table, stat] of Object.entries(stats)) {
      console.log(`${table.padEnd(20)}: ${stat.migrated}/${stat.total} migrated, ${stat.errors} errors${stat.orphaned ? `, ${stat.orphaned.length} orphaned` : ''}`);
      totalMigrated += stat.migrated;
      totalErrors += stat.errors;
      if (stat.orphaned) totalOrphaned += stat.orphaned.length;
    }
    
    console.log('');
    console.log(`TOTAL: ${totalMigrated} migrated, ${totalErrors} errors, ${totalOrphaned} orphaned`);
    
    // ========================================================================
    // Save legacy score backfill log
    // ========================================================================
    if (stats.supervisor_scores.legacyBackfilled.length > 0) {
      const logPath = join(__dirname, 'legacy-score-backfill-log.json');
      const logData = {
        migration_date: new Date().toISOString(),
        mode: DRY_RUN ? 'DRY_RUN' : 'LIVE_MIGRATION',
        total_backfilled: stats.supervisor_scores.legacyBackfilled.length,
        explanation: 'These supervisor scores were migrated from legacy single-score format where only the overall score existed. The 4 sub-scores (technical_skills, communication, teamwork, professionalism) were set equal to the historical score to satisfy NOT NULL constraints and allow the auto-calculation trigger to work correctly. These sub-scores are estimates, not independently graded.',
        backfilled_records: stats.supervisor_scores.legacyBackfilled
      };
      
      fs.writeFileSync(logPath, JSON.stringify(logData, null, 2));
      
      console.log('');
      console.log('⚠️  LEGACY SCORE BACKFILL REPORT:');
      console.log(`   ${stats.supervisor_scores.legacyBackfilled.length} score(s) backfilled from legacy format`);
      console.log(`   Log saved to: ${logPath}`);
      console.log('   These scores have estimated sub-scores (not independently graded)');
    }
    
    if (DRY_RUN) {
      if (totalErrors === 0 && totalOrphaned === 0) {
        console.log('');
        console.log('✅ DRY RUN PASSED! Safe to proceed with real migration.');
        console.log('   Run without --dry-run flag to execute real migration.');
      } else {
        console.log('');
        console.log('❌ DRY RUN FOUND ISSUES! Fix these before real migration:');
        if (totalOrphaned > 0) {
          console.log(`   - ${totalOrphaned} orphaned records (invalid foreign keys)`);
        }
        if (totalErrors > 0) {
          console.log(`   - ${totalErrors} errors`);
        }
      }
    } else {
      console.log('');
      console.log('🎉 MIGRATION COMPLETE!');
    }
    
  } catch (error) {
    console.error('');
    console.error('❌ MIGRATION FAILED:');
    console.error(error);
    process.exit(1);
  }
}

main();
