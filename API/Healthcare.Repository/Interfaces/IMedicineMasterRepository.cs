using Healthcare.DTOs.Medicine;

namespace Healthcare.Repository.Interfaces;

public interface IMedicineMasterRepository
{
    Task<IEnumerable<MedicineCategoryDto>> GetCategoriesAsync();

    Task<IEnumerable<MedicineTypeDto>> GetTypesAsync();

    Task<IEnumerable<MedicineUnitDto>> GetUnitsAsync();

    Task<IEnumerable<MedicineMasterDto>> GetAllAsync(MedicineMasterFilter filter);

    Task<MedicineMasterDto?> GetByIdAsync(int medicineId);

    Task<MedicineMasterResult> CreateAsync(MedicineMasterRequest request, int createdBy);

    Task<MedicineMasterResult> UpdateAsync(int medicineId, MedicineMasterRequest request, int modifiedBy);

    Task<MedicineMasterResult> DeleteAsync(int medicineId, int modifiedBy);
}
