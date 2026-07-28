// Test script to verify college-based workflow logic
const supabase = require('./routes/utils/supabaseClient');

async function testCollegeWorkflow() {
  console.log('Testing College-Based Result Publishing Workflow\n');
  console.log('='.repeat(70));
  
  // Get all students and their college info
  const { data: students, error } = await supabase
    .from('students')
    .select(`
      id,
      college_name,
      college_manager_id,
      result_published_by_college,
      userId:users!students_user_id_fkey(id, full_name, email)
    `);
  
  if (error) {
    console.error('Error fetching students:', error);
    return;
  }
  
  console.log(`\nFound ${students?.length || 0} students\n`);
  
  // Group by workflow path
  const hawassaStudents = [];
  const selamStudents = [];
  const otherCollegeStudents = [];
  const noCollegeStudents = [];
  
  for (const student of students || []) {
    const collegeName = student.college_name?.trim() || '';
    
    if (collegeName === 'Hawassa Polytechnic College') {
      hawassaStudents.push(student);
    } else if (collegeName === 'Selam College') {
      selamStudents.push(student);
    } else if (collegeName) {
      otherCollegeStudents.push(student);
    } else {
      noCollegeStudents.push(student);
    }
  }
  
  // Display Path A students (require college approval)
  console.log('PATH A: Students requiring college approval (Hawassa/Selam)');
  console.log('-'.repeat(70));
  
  if (hawassaStudents.length > 0) {
    console.log(`\n${hawassaStudents.length} Hawassa Polytechnic College students:`);
    for (const s of hawassaStudents) {
      console.log(`  - ${s.userId?.full_name || 'Unknown'} (${s.userId?.email || 'no email'})`);
      console.log(`    Student ID: ${s.id}`);
      console.log(`    College Manager ID: ${s.college_manager_id || 'NOT ASSIGNED ⚠️'}`);
      console.log(`    Published by College: ${s.result_published_by_college ? 'YES ✓' : 'NO'}`);
      
      if (s.college_manager_id) {
        const { data: cm } = await supabase
          .from('users')
          .select('full_name, email')
          .eq('id', s.college_manager_id)
          .single();
        if (cm) {
          console.log(`    → Will notify: ${cm.full_name} (${cm.email})`);
        }
      }
      console.log();
    }
  } else {
    console.log('  No Hawassa students found\n');
  }
  
  if (selamStudents.length > 0) {
    console.log(`${selamStudents.length} Selam College students:`);
    for (const s of selamStudents) {
      console.log(`  - ${s.userId?.full_name || 'Unknown'} (${s.userId?.email || 'no email'})`);
      console.log(`    Student ID: ${s.id}`);
      console.log(`    College Manager ID: ${s.college_manager_id || 'NOT ASSIGNED ⚠️'}`);
      console.log(`    Published by College: ${s.result_published_by_college ? 'YES ✓' : 'NO'}`);
      
      if (s.college_manager_id) {
        const { data: cm } = await supabase
          .from('users')
          .select('full_name, email')
          .eq('id', s.college_manager_id)
          .single();
        if (cm) {
          console.log(`    → Will notify: ${cm.full_name} (${cm.email})`);
        }
      }
      console.log();
    }
  } else {
    console.log('  No Selam students found\n');
  }
  
  // Display Path B students (immediate visibility)
  console.log('\n' + '='.repeat(70));
  console.log('PATH B: Students with immediate visibility (no/other college)');
  console.log('-'.repeat(70));
  
  if (otherCollegeStudents.length > 0) {
    console.log(`\n${otherCollegeStudents.length} students from other colleges:`);
    for (const s of otherCollegeStudents) {
      console.log(`  - ${s.userId?.full_name || 'Unknown'} (${s.userId?.email || 'no email'})`);
      console.log(`    College: "${s.college_name}"`);
      console.log(`    Student ID: ${s.id}`);
      console.log(`    → Will notify: Student directly`);
      console.log(`    ⚠️ Note: Still blocked by Gate 2 if college_name exists`);
      console.log();
    }
  } else {
    console.log('  No other college students found\n');
  }
  
  if (noCollegeStudents.length > 0) {
    console.log(`${noCollegeStudents.length} students with no college:`);
    for (const s of noCollegeStudents) {
      console.log(`  - ${s.userId?.full_name || 'Unknown'} (${s.userId?.email || 'no email'})`);
      console.log(`    Student ID: ${s.id}`);
      console.log(`    → Will notify: Student directly`);
      console.log(`    ✓ Gate 2 bypassed - immediate visibility`);
      console.log();
    }
  } else {
    console.log('  No students without college found\n');
  }
  
  // Summary
  console.log('='.repeat(70));
  console.log('SUMMARY');
  console.log('-'.repeat(70));
  console.log(`Path A (College Approval Required): ${hawassaStudents.length + selamStudents.length} students`);
  console.log(`  - Hawassa: ${hawassaStudents.length}`);
  console.log(`  - Selam: ${selamStudents.length}`);
  console.log(`Path B (Immediate Visibility): ${otherCollegeStudents.length + noCollegeStudents.length} students`);
  console.log(`  - Other colleges: ${otherCollegeStudents.length}`);
  console.log(`  - No college: ${noCollegeStudents.length}`);
  console.log(`Total: ${students?.length || 0} students`);
  console.log('='.repeat(70));
  
  // Check for potential issues
  console.log('\nPOTENTIAL ISSUES:');
  const hawassaWithoutManager = hawassaStudents.filter(s => !s.college_manager_id);
  const selamWithoutManager = selamStudents.filter(s => !s.college_manager_id);
  
  if (hawassaWithoutManager.length > 0 || selamWithoutManager.length > 0) {
    console.log(`⚠️  ${hawassaWithoutManager.length + selamWithoutManager.length} Hawassa/Selam students have no college_manager_id assigned!`);
    console.log('   These students will fall back to generic message without manager name.');
  } else {
    console.log('✓ All Hawassa/Selam students have college managers assigned');
  }
}

testCollegeWorkflow()
  .then(() => {
    console.log('\nTest complete');
    process.exit(0);
  })
  .catch(err => {
    console.error('Test failed:', err);
    process.exit(1);
  });
