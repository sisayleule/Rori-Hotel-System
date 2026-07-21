// Import the User mongoose model from our models directory to perform user account operations.
const User = require('../models/User'); // Load User schema module.
// REMOVED QRToken import - QR token attendance system completely removed in Phase 8.
// Import bcryptjs module to perform secure hashing on our default accounts passwords.
const bcrypt = require('bcryptjs'); // Load bcrypt package.
// REMOVED uuid import - no longer needed after QR token system removal in Phase 8.
// Declare the async seedData function to populate default databases records on installation boot.
const seedData = async () => { // Begin seedData function.
  // Use try catch blocks to handle any runtime failures during DB seeding process.
  try { // Start error trapping boundary block.
    // Define an array storing our 7 default hotel staff and college manager accounts properties.
    const defaultStaff = [ // Open staff array list.
      { // First item represents our HR Manager.
        fullName: 'HR Manager', // Name parameter configuration.
        email: 'hr@rorihotel.com', // Login email credential tracking parameter.
        password: 'hr123456', // Passphrase tracking parameter.
        role: 'hr' // System role registration code.
      }, // Close HR Manager object descriptor.
      { // Second item represents the Front Office Supervisor.
        fullName: 'Front Office Supervisor', // Name parameter configuration.
        email: 'fo@rorihotel.com', // Login email credential tracking parameter.
        password: 'sup123456', // Passphrase tracking parameter.
        role: 'supervisor_fo' // System role registration code.
      }, // Close Front Office Supervisor object descriptor.
      { // Third item represents the Housekeeping Supervisor.
        fullName: 'Housekeeping Supervisor', // Name parameter configuration.
        email: 'hk@rorihotel.com', // Login email credential tracking parameter.
        password: 'sup123456', // Passphrase tracking parameter.
        role: 'supervisor_hk' // System role registration code.
      }, // Close Housekeeping Supervisor object descriptor.
      { // Fourth item represents the Kitchen Supervisor.
        fullName: 'Kitchen Supervisor', // Name parameter configuration.
        email: 'kt@rorihotel.com', // Login email credential tracking parameter.
        password: 'sup123456', // Passphrase tracking parameter.
        role: 'supervisor_kt' // System role registration code.
      }, // Close Kitchen Supervisor object descriptor.
      { // Fifth item represents the Food & Beverage Supervisor.
        fullName: 'F&B Supervisor', // Name parameter configuration.
        email: 'fb@rorihotel.com', // Login email credential tracking parameter.
        password: 'sup123456', // Passphrase tracking parameter.
        role: 'supervisor_fb' // System role registration code.
      }, // Close F&B Supervisor object descriptor.
      { // Sixth item represents the Hawassa Polytechnic College Manager account.
        fullName: 'Hawassa Polytechnic College Manager', // Name parameter for Hawassa college manager.
        email: 'poly@hawassacollege.edu.et', // Login email credential for Hawassa Polytechnic college.
        password: 'college123', // Passphrase tracking parameter for college manager login.
        role: 'college_manager', // System role code for college manager authorization.
        collegeName: 'Hawassa Polytechnic College' // College name field identifying which college this manager belongs to.
      }, // Close Hawassa Polytechnic College Manager object descriptor.
      { // Seventh item represents the Selam College Manager account.
        fullName: 'Selam College Manager', // Name parameter for Selam college manager.
        email: 'manager@selamcollege.edu.et', // Login email credential for Selam college.
        password: 'college123', // Passphrase tracking parameter for college manager login.
        role: 'college_manager', // System role code for college manager authorization.
        collegeName: 'Selam College' // College name field identifying which college this manager belongs to.
      } // Close Selam College Manager object descriptor.
    ]; // Close staff array mapping variable.
    // Execute a loops cycle targeting each staff record in sequence.
    for (let index = 0; index < defaultStaff.length; index++) { // Begin loop check.
      // Reference individual staff user properties using index keys.
      const staffMember = defaultStaff[index]; // Fetch staff dataset reference.
      // Encrypt the plain text password input parameters utilizing salt rounds score index 10.
      const hashedPassword = await bcrypt.hash(staffMember.password, 10); // Run hashing computation using bcrypt helper.
      // Query the database to inspect if a unique users record matches this email.
      const existingUser = await User.findOne({ email: staffMember.email }); // Search database using mongoose query helper.
      // If the email address is already taken we update files to ensure password hash is present.
      if (existingUser) { // Conditional logic check.
        existingUser.password = hashedPassword; // Update password hash.
        existingUser.fullName = staffMember.fullName; // Update full name.
        existingUser.role = staffMember.role; // Update user role.
        // Update collegeName field for college_manager role users only.
        if (staffMember.role === 'college_manager' && staffMember.collegeName) { // Check if this is a college manager account.
          existingUser.collegeName = staffMember.collegeName; // Update collegeName field with the college this manager belongs to.
        } // Close college manager field update check.
        await existingUser.save(); // Save updated document.
        console.log(`Updated existing user: ${staffMember.email}`); // Output to console.
      // If user does not exist in local datastore, we proceed to registration steps.
      } else { // Handle creation logic.
        // Prepare user creation data object with all required fields.
        const userData = { // Open user data object.
          fullName: staffMember.fullName, // Assign full name parameters.
          email: staffMember.email, // Assign login email credential parameter.
          password: hashedPassword, // Pass secure bcrypt hash.
          role: staffMember.role // Bind permission metadata role key.
        }; // Close user data object.
        // Add collegeName field only for college_manager role users.
        if (staffMember.role === 'college_manager' && staffMember.collegeName) { // Check if this is a college manager with collegeName.
          userData.collegeName = staffMember.collegeName; // Add collegeName field to creation data.
        } // Close college manager field check.
        // Save the new user record onto Database collection by instantiating User model.
        await User.create(userData); // Invoke creation database process with prepared userData object.
        // Print success logs upon registration event confirmation.
        console.log(`Created new staff user successfully: ${staffMember.email}`); // Log statement indicating success.
      } // Close user conditional check database branch.
    } // End staff iteration cycle.
    
    // LINK EXISTING STUDENTS TO THEIR COLLEGE MANAGERS — This section automatically connects students to the correct college manager based on collegeName match.
    // Import Student model to query and update student records.
    const Student = require('../models/Student'); // Load Student model.
    
    // Find the Hawassa Polytechnic College Manager user account from database using email lookup.
    const hawassaManager = await User.findOne({ email: 'poly@hawassacollege.edu.et' }); // Query for Hawassa college manager.
    // Find the Selam College Manager user account from database using email lookup.
    const selamManager = await User.findOne({ email: 'manager@selamcollege.edu.et' }); // Query for Selam college manager.
    
    // Link all students with Hawassa Polytechnic College to the Hawassa manager if manager exists.
    if (hawassaManager) { // Check if Hawassa manager account exists in database.
      // Update all student records that have collegeName matching Hawassa Polytechnic College.
      const hawassaUpdateResult = await Student.updateMany( // Execute bulk update query.
        { collegeName: 'Hawassa Polytechnic College' }, // Filter condition - find all students from this college.
        { collegeManagerId: hawassaManager._id } // Update operation - set their collegeManagerId to this manager.
      ); // Close updateMany query.
      console.log(`Linked ${hawassaUpdateResult.modifiedCount} Hawassa Polytechnic College students to their manager`); // Log how many students were linked.
    } // Close Hawassa manager check.
    
    // Link all students with Selam College to the Selam manager if manager exists.
    if (selamManager) { // Check if Selam manager account exists in database.
      // Update all student records that have collegeName matching Selam College.
      const selamUpdateResult = await Student.updateMany( // Execute bulk update query.
        { collegeName: 'Selam College' }, // Filter condition - find all students from this college.
        { collegeManagerId: selamManager._id } // Update operation - set their collegeManagerId to this manager.
      ); // Close updateMany query.
      console.log(`Linked ${selamUpdateResult.modifiedCount} Selam College students to their manager`); // Log how many students were linked.
    } // Close Selam manager check.
    
    // REMOVED QR token generation section - QR code attendance system completely removed in Phase 8.
    // Previous code generated QR tokens for the 4 departments (Front Office, Housekeeping, Kitchen, F&B Service).
    // This functionality is no longer needed as attendance tracking has been removed from the system.
  } catch (error) { // Catch block to capture runtime seeding faults.
    // Log unexpected exceptions within running console logs.
    console.error('System Seeding database error:', error); // Report exception details.
  } // Terminate try-catch block structure.
}; // End async seedData function.
module.exports = { seedData }; // Export our seeding subroutine capability.
