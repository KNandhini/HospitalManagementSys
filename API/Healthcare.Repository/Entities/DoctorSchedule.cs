namespace Healthcare.Repository.Entities;

/// <summary>A row of tbl_DoctorConfiguration (weekly template, no dates).</summary>
public class DoctorConfiguration
{
    public int ConfigId { get; set; }
    public int DoctorId { get; set; }

    /// <summary>1 = Monday ... 7 = Sunday.</summary>
    public int DayOfWeek { get; set; }

    public TimeSpan StartTime { get; set; }
    public TimeSpan EndTime { get; set; }
    public int SlotMinutes { get; set; }
    public TimeSpan? BreakStartTime { get; set; }
    public TimeSpan? BreakEndTime { get; set; }
    public bool AllowBooking { get; set; }
    public bool IsActive { get; set; }
    public DateTime CreatedAt { get; set; }
}

/// <summary>
/// A row of tbl_DoctorScheduleNew. Also used to carry the sessions and block
/// details sent to sp_UpdateSchedule and sp_SaveBlock.
/// </summary>
public class DoctorSchedule
{
    public int ScheduleId { get; set; }
    public int DoctorId { get; set; }
    public DateTime DateFrom { get; set; }
    public DateTime DateTo { get; set; }

    /// <summary>"Config" or "Manual".</summary>
    public string Source { get; set; } = string.Empty;

    /// <summary>Regular, ExtraHours, ExtraDay, Leave, LateArrival, Meeting or Training.</summary>
    public string EntryType { get; set; } = string.Empty;

    public TimeSpan? StartTime { get; set; }
    public TimeSpan? EndTime { get; set; }
    public int? SlotMinutes { get; set; }
    public bool AllowBooking { get; set; } = true;
    public string? Reason { get; set; }

    /// <summary>"Active" or "Cancelled".</summary>
    public string Status { get; set; } = string.Empty;

    public DateTime CreatedAt { get; set; }
}

/// <summary>One row of sp_GetSchedule (one date).</summary>
public class DoctorDailySchedule
{
    public DateTime ScheduleDate { get; set; }
    public TimeSpan? StartTime { get; set; }
    public TimeSpan? EndTime { get; set; }
    public int Slots { get; set; }
    public int BreakSlots { get; set; }
    public int BlockedSlots { get; set; }
    public int Booked { get; set; }
    public int Available { get; set; }
    public string Status { get; set; } = string.Empty;
    public TimeSpan? BreakStartTime { get; set; }
    public TimeSpan? BreakEndTime { get; set; }
    public TimeSpan? BlockStartTime { get; set; }
    public TimeSpan? BlockEndTime { get; set; }
    public string? BlockType { get; set; }
    public string? BlockReason { get; set; }
}

/// <summary>One row of sp_GetAvailableSlots.</summary>
public class AvailableSlot
{
    public TimeSpan SlotStart { get; set; }
    public TimeSpan SlotEnd { get; set; }
}

/// <summary>Result of sp_SaveBlock.</summary>
public class DoctorBlockResult
{
    public int ScheduleId { get; set; }
    public int AffectedAppointments { get; set; }
}