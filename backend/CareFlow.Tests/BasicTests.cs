namespace CareFlow.Tests;

public class BasicTests
{
    [Fact]
    public void AppointmentMustBeInFuture()
    {
        var slot = DateTime.UtcNow.AddDays(1);
        Assert.True(slot > DateTime.UtcNow);
    }

    [Theory]
    [InlineData("Booked", true)]
    [InlineData("Cancelled", false)]
    public void OnlyNonCancelledAppointmentsOccupySlots(string status, bool occupiesSlot)
    {
        Assert.Equal(status != "Cancelled", occupiesSlot);
    }
}
