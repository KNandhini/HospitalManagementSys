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

}

