
const complaintForm = document.getElementById("complaintForm");

complaintForm.addEventListener("submit", async function(event) {
    event.preventDefault();

    const complaint = {
        name: document.getElementById("name").value,
        employeeId: document.getElementById("employeeId").value,
        email: document.getElementById("email").value,
        mobile: document.getElementById("mobile").value,
        location: document.getElementById("location").value,
        department: document.getElementById("department").value,
        equipment: document.getElementById("equipment").value,
        description: document.getElementById("description").value,
        priority: document.getElementById("priority").value
    };

    try {
        const response = await fetch("/api/complaints", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify(complaint)
        });

        const result = await response.json();

        if (!response.ok) {
            throw new Error(result.message);
        }

        
document.querySelector(".complaint-form").style.display = "none";

document.getElementById("displayComplaintId").textContent =
    "#" + result.complaintId;

document.getElementById("successScreen").style.display = "block";


    } catch (error) {
        alert("Error submitting complaint: " + error.message);
    }
});
