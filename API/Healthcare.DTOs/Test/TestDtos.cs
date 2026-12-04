using System.ComponentModel.DataAnnotations;

namespace Healthcare.DTOs.Test;

public class TestMasterDto
{
    public int TestId { get; set; }
    public string? TestCode { get; set; }
    public string TestName { get; set; } = "";
    public string? ShortName { get; set; }

    public int? DepartmentId { get; set; }
    public string? DepartmentCode { get; set; }
    public string? DepartmentName { get; set; }

    public int? CategoryId { get; set; }
    public string? CategoryCode { get; set; }
    public string? CategoryName { get; set; }

    public int? SampleTypeId { get; set; }
    public string? SampleTypeCode { get; set; }
    public string? SampleTypeName { get; set; }

    public decimal? Price { get; set; }
    public string? Description { get; set; }
    public string? TurnaroundTime { get; set; }
    public string? PreparationInstructions { get; set; }

    public int DisplayOrder { get; set; }
    public bool IsActive { get; set; }

    public DateTime CreatedDate { get; set; }
    public int CreatedBy { get; set; }
    public DateTime? ModifiedDate { get; set; }
    public int? ModifiedBy { get; set; }
}

public class TestMasterRequest
{
    [StringLength(50)]
    public string? TestCode { get; set; }

    [Required]
    [StringLength(200)]
    public string TestName { get; set; } = "";

    [StringLength(100)]
    public string? ShortName { get; set; }

    public int? DepartmentId { get; set; }
    public int? CategoryId { get; set; }
    public int? SampleTypeId { get; set; }

    [Range(typeof(decimal), "0", "9999999999999999.99")]
    public decimal? Price { get; set; }

    [StringLength(1000)]
    public string? Description { get; set; }

    [StringLength(100)]
    public string? TurnaroundTime { get; set; }

    [StringLength(2000)]
    public string? PreparationInstructions { get; set; }

    public int DisplayOrder { get; set; } = 0;
    public bool IsActive { get; set; } = false;
}

public class TestMasterFilter
{
    public int? TestId { get; set; }
    public int? DepartmentId { get; set; }
    public int? CategoryId { get; set; }
    public int? SampleTypeId { get; set; }
    public bool? IsActive { get; set; }
    public string? SearchText { get; set; }
}

public class TestMasterResult
{
    public int TestId { get; set; }
    public int Status { get; set; }
    public string Message { get; set; } = "";
}