using System;
using System.Collections.Generic;
using System.ComponentModel.DataAnnotations;
using System.Text;

namespace Healthcare.DTOs.DoctorSchedule
{
    // ------------------------------------------------------------------
    // Weekly template (Assign Schedule popup) -> tbl_DoctorConfiguration
    // ------------------------------------------------------------------

    /// <summary>
    /// One working session on a weekday. A break is the gap between two sessions,
    /// e.g. 09:00-14:00 and 15:00-17:00 means a 14:00-15:00 break.
    /// </summary>
    public class ConfigSessionDto
    {
        /// <summary>1 = Monday ... 7 = Sunday.</summary>
        [Range(1, 7)]
        public int DayOfWeek { get; set; }

        public TimeSpan StartTime { get; set; }

        public TimeSpan EndTime { get; set; }

        [Range(1, 480)]
        public int SlotMinutes { get; set; }

        public bool AllowBooking { get; set; } = true;
    }

    public class SaveDoctorConfigurationDto
    {
        /// <summary>
        /// The doctor's whole weekly template. It replaces the existing one,
        /// so an empty list clears the template.
        /// </summary>
        [Required]
        public List<ConfigSessionDto> Sessions { get; set; } = new();
    }

    public class DoctorConfigurationResponseDto
    {
        public int ConfigId { get; set; }
        public int DoctorId { get; set; }
        public int DayOfWeek { get; set; }
        public TimeSpan StartTime { get; set; }
        public TimeSpan EndTime { get; set; }
        public int SlotMinutes { get; set; }
        public bool AllowBooking { get; set; }
        public bool IsActive { get; set; }
        public DateTime CreatedAt { get; set; }
    }

    // ------------------------------------------------------------------
    // Update Schedule popup -> tbl_DoctorScheduleNew (Source = 'Manual')
    // ------------------------------------------------------------------

    public class ScheduleSessionDto
    {
        public TimeSpan StartTime { get; set; }

        public TimeSpan EndTime { get; set; }

        [Range(1, 480)]
        public int SlotMinutes { get; set; }

        public bool AllowBooking { get; set; } = true;
    }

    public class UpdateDoctorScheduleDto
    {
        /// <summary>The single date being changed.</summary>
        public DateTime ScheduleDate { get; set; }

        /// <summary>"ExtraHours" or "ExtraDay".</summary>
        [Required, RegularExpression("^(ExtraHours|ExtraDay)$")]
        public string EntryType { get; set; } = "ExtraHours";

        /// <summary>One entry per working block (a lunch gap = two sessions).</summary>
        [Required, MinLength(1)]
        public List<ScheduleSessionDto> Sessions { get; set; } = new();

        [MaxLength(200)]
        public string? Reason { get; set; }
    }

    // ------------------------------------------------------------------
    // Block Calendar -> tbl_DoctorScheduleNew (Source = 'Manual')
    // ------------------------------------------------------------------

    public class CreateDoctorBlockDto
    {
        public DateTime DateFrom { get; set; }

        public DateTime DateTo { get; set; }

        /// <summary>"Leave", "LateArrival", "Meeting" or "Training".</summary>
        [Required, RegularExpression("^(Leave|LateArrival|Meeting|Training)$")]
        public string BlockType { get; set; } = "Leave";

        /// <summary>Leave both times empty for a full-day block.</summary>
        public TimeSpan? TimeFrom { get; set; }

        public TimeSpan? TimeTo { get; set; }

        [MaxLength(200)]
        public string? Reason { get; set; }
    }

    public class DoctorBlockResultDto
    {
        public int ScheduleId { get; set; }

        /// <summary>Active appointments inside the block, for the reschedule / cancel flow.</summary>
        public int AffectedAppointments { get; set; }
    }

    // ------------------------------------------------------------------
    // Reads
    // ------------------------------------------------------------------

    /// <summary>A manual change (extra hours, extra day or block) as stored.</summary>
    public class DoctorScheduleChangeResponseDto
    {
        public int ScheduleId { get; set; }
        public int DoctorId { get; set; }
        public DateTime DateFrom { get; set; }
        public DateTime DateTo { get; set; }
        public string Source { get; set; } = string.Empty;
        public string EntryType { get; set; } = string.Empty;
        public TimeSpan? StartTime { get; set; }
        public TimeSpan? EndTime { get; set; }
        public int? SlotMinutes { get; set; }
        public bool AllowBooking { get; set; }
        public string? Reason { get; set; }
        public string Status { get; set; } = string.Empty;
        public DateTime CreatedAt { get; set; }
    }

    /// <summary>One row per date for the AdminDoctorSchedule grid.</summary>
    public class DoctorDailyScheduleDto
    {
        public DateTime ScheduleDate { get; set; }
        public TimeSpan? StartTime { get; set; }
        public TimeSpan? EndTime { get; set; }
        public int Slots { get; set; }
        public int BreakSlots { get; set; }
        public int BlockedSlots { get; set; }
        public int Booked { get; set; }
        public int Available { get; set; }

        /// <summary>Available, Full, Partial Leave, On Leave or Not Available.</summary>
        public string Status { get; set; } = string.Empty;
    }

    public class AvailableSlotDto
    {
        public TimeSpan SlotStart { get; set; }
        public TimeSpan SlotEnd { get; set; }
    }
}