using System;
using System.ComponentModel.DataAnnotations;

namespace Healthcare.DTOs.Medicine
{
    /*
    |--------------------------------------------------------------------------
    | MedicineCategoryDto
    |--------------------------------------------------------------------------
    */
    public class MedicineCategoryDto
    {
        public int CategoryId { get; set; }
        public string CategoryCode { get; set; } = string.Empty;
        public string CategoryName { get; set; } = string.Empty;
        public string? Description { get; set; }
        public int DisplayOrder { get; set; }
        public bool IsActive { get; set; }
    }

    /*
    |--------------------------------------------------------------------------
    | MedicineTypeDto
    |--------------------------------------------------------------------------
    */
    public class MedicineTypeDto
    {
        public int TypeId { get; set; }
        public string TypeCode { get; set; } = string.Empty;
        public string TypeName { get; set; } = string.Empty;
        public string? Description { get; set; }
        public int DisplayOrder { get; set; }
        public bool IsActive { get; set; }
    }

    /*
    |--------------------------------------------------------------------------
    | MedicineUnitDto
    |--------------------------------------------------------------------------
    */
    public class MedicineUnitDto
    {
        public int UnitId { get; set; }
        public string UnitCode { get; set; } = string.Empty;
        public string UnitName { get; set; } = string.Empty;
        public string? Description { get; set; }
        public int DisplayOrder { get; set; }
        public bool IsActive { get; set; }
    }

    /*
    |--------------------------------------------------------------------------
    | MedicineMasterDto
    |--------------------------------------------------------------------------
    */
    public class MedicineMasterDto
    {
        public int MedicineId { get; set; }
        public string? MedicineCode { get; set; }
        public string MedicineName { get; set; } = string.Empty;
        public string? GenericName { get; set; }
        public string? BrandName { get; set; }
        public int? CategoryId { get; set; }
        public int? TypeId { get; set; }
        public decimal? Strength { get; set; }
        public int? UnitId { get; set; }
        public string? Manufacturer { get; set; }
        public decimal? Price { get; set; }
        public string? Description { get; set; }
        public string? StorageInstructions { get; set; }
        public bool PrescriptionRequired { get; set; }
        public int DisplayOrder { get; set; }
        public bool IsActive { get; set; }
        public string? CategoryName { get; set; }
        public string? TypeName { get; set; }
        public string? UnitName { get; set; }
        public DateTime CreatedDate { get; set; }
        public int CreatedBy { get; set; }
        public DateTime? ModifiedDate { get; set; }
        public int? ModifiedBy { get; set; }
    }

    /*
    |--------------------------------------------------------------------------
    | MedicineMasterRequest
    |--------------------------------------------------------------------------
    */
    public class MedicineMasterRequest
    {
        [StringLength(50)]
        public string? MedicineCode { get; set; }
        [Required]
        [StringLength(200)]
        public string MedicineName { get; set; } = string.Empty;
        [StringLength(200)]
        public string? GenericName { get; set; }
        [StringLength(150)]
        public string? BrandName { get; set; }
        public int? CategoryId { get; set; }
        public int? TypeId { get; set; }
        public decimal? Strength { get; set; }
        public int? UnitId { get; set; }
        [StringLength(200)]
        public string? Manufacturer { get; set; }
        public decimal? Price { get; set; }
        [StringLength(1000)]
        public string? Description { get; set; }
        [StringLength(1000)]
        public string? StorageInstructions { get; set; }
        public bool PrescriptionRequired { get; set; } = true;
        public int DisplayOrder { get; set; }
        public bool IsActive { get; set; }
    }

    /*
    |--------------------------------------------------------------------------
    | MedicineMasterFilter
    |--------------------------------------------------------------------------
    */
    public class MedicineMasterFilter
    {
        public int? MedicineId { get; set; }
        public int? CategoryId { get; set; }
        public int? TypeId { get; set; }
        public int? UnitId { get; set; }
        public bool? IsActive { get; set; }
        public bool? PrescriptionRequired { get; set; }
        public string? SearchText { get; set; }
    }

    /*
    |--------------------------------------------------------------------------
    | MedicineMasterResult
    |--------------------------------------------------------------------------
    */
    public class MedicineMasterResult
    {
        public int MedicineId { get; set; }
        public int Status { get; set; }
        public string Message { get; set; } = string.Empty;
    }

}
