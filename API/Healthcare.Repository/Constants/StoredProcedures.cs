namespace Healthcare.Repository.Constants;

/// <summary>
/// Central reference for every stored procedure used by the repositories.
/// Rename a procedure in SQL, update it once here, and every call site follows.
/// </summary>
public static class StoredProcedures
{
    // =========================
    // Doctor
    // =========================
    public const string GetById = "sp_Doctor_GetById";
    public const string GetAll = "sp_Doctor_GetAll";
    public const string Search = "sp_Doctor_Search";
    public const string Create = "sp_Doctor_Create";
    public const string Update = "sp_Doctor_Update";
    public const string Delete = "sp_Doctor_Delete";
    public const string GetPhoto = "dbo.sp_Doctor_GetPhoto";

    // =========================
    // Doctor Schedule
    // =========================
    public const string ScheduleCreate = "sp_DoctorSchedule_Create";
    public const string ScheduleUpdate1 = "sp_DoctorSchedule_Update";
    public const string ScheduleDelete = "sp_DoctorSchedule_Delete";
    public const string ScheduleGetById = "sp_DoctorSchedule_GetById";
    public const string ScheduleGetByDoctor = "sp_DoctorSchedule_GetByDoctor";

    // =========================
    // Patient
    // =========================
    public const string PatientGetById = "sp_GetPatientById";
    public const string PatientGetAll = "sp_GetAllPatients";
    public const string PatientSearch = "sp_GetPatientDetails";
    public const string PatientCreate = "sp_InsertPatient";
    public const string PatientUpdate = "sp_UpdatePatient";
    public const string PatientDelete = "sp_DeletePatient";
    public const string PatientGetPhoto = "dbo.sp_Patient_GetPhoto";

    // =========================
    // Configuration
    // =========================
    public const string ConfigurationGet = "dbo.sp_GetConfiguration";
    public const string ConfigurationSave = "dbo.sp_SaveConfiguration";
    public const string ConfigurationDeactivate = "dbo.sp_DeactivateConfiguration";

    // =========================
    // Schedule
    // =========================
    public const string ScheduleGet = "dbo.sp_GetSchedule";
    public const string ScheduleGetAvailableSlots = "dbo.sp_GetAvailableSlots";
    public const string ScheduleGetChanges = "dbo.sp_GetScheduleChanges";
    public const string ScheduleUpdate = "dbo.sp_UpdateSchedule";
    public const string ScheduleBlockCreate = "dbo.sp_SaveBlock";
    public const string ScheduleCancelChange = "dbo.sp_CancelScheduleChange";
    // =========================
    // Appointment
    // =========================
    public const string AppointmentCreate = "sp_Appointment_Create";
    public const string AppointmentGetById = "sp_Appointment_GetById";
    public const string AppointmentGetByPatient = "sp_Appointment_GetByPatient";
    public const string AppointmentCancel = "sp_Appointment_Cancel";
    public const string AppointmentSearch = "sp_Appointment_Search";   // also used for "get all" (all params NULL)
    public const string AppointmentPatientSearch = "dbo.sp_SearchPatients";
    public const string AppointmentReschedule = "sp_Appointment_Reschedule";

    public const string VisitCreate = "sp_Visit_Create";
    public const string VisitGet = "sp_Visit_GetById";
    //public const string VisitSaveVitals = "sp_Visit_SaveVitals";
    public const string VitalMasterGetAll = "sp_VitalMaster_GetAll";
    public const string VitalMasterCreate = "sp_VitalMaster_Create";
    public const string VitalMasterUpdate = "sp_VitalMaster_Update";
    public const string VitalMasterDelete = "sp_VitalMaster_Delete";
    public const string VisitVitalGet = "sp_VisitVital_GetByVisit";
    public const string VisitVitalSave = "sp_VisitVital_Save";
    public const string VisitVitalDelete = "sp_VisitVital_Delete";


    // =========================
    // Test Master Dropdowns
    // =========================
    public const string GetDepartments = "sp_GetDepartments";
    public const string GetCategories = "sp_GetCategories";
    public const string GetSampleTypes = "sp_GetSampleTypes";

    // =========================
    // Test Master CRUD
    // =========================
    public const string GetTestMaster = "sp_GetTestMaster";
    public const string InsertTestMaster = "sp_InsertTestMaster";
    public const string UpdateTestMaster = "sp_UpdateTestMaster";
    public const string DeleteTestMaster = "sp_DeleteTestMaster";


    // =========================
    // Medicine CRUD
    // =========================

    public const string GetMedicineCategories = "sp_GetMedicineCategories";
    public const string GetMedicineTypes = "sp_GetMedicineTypes";
    public const string GetMedicineUnits = "sp_GetMedicineUnits";
    public const string GetMedicineMaster = "sp_GetMedicineMaster";
    public const string InsertMedicineMaster = "sp_InsertMedicineMaster";
    public const string UpdateMedicineMaster = "sp_UpdateMedicineMaster";
    public const string DeleteMedicineMaster = "sp_DeleteMedicineMaster";
    // 1) Add to Healthcare.Repository.Constants.StoredProcedures
    public const string PrescriptionGet = "sp_Prescription_Get";
    public const string PrescriptionInsert = "sp_Prescription_Insert";
    public const string PrescriptionUpdate = "sp_Prescription_Update";
    public const string PrescriptionDelete = "sp_Prescription_Delete";
    public const string ConsultationGet = "sp_Consultation_Get";
    public const string ConsultationInsert = "sp_Consultation_Insert";
    public const string ConsultationUpdate = "sp_Consultation_Update";
    public const string ConsultationDelete = "sp_Consultation_Delete";
    public const string InvestigationGet = "dbo.sp_Investigation_Get";
    public const string InvestigationInsert = "dbo.sp_Investigation_Insert";
    public const string InvestigationUpdate = "dbo.sp_Investigation_Update";
    public const string InvestigationDelete = "dbo.sp_Investigation_Delete";
}

