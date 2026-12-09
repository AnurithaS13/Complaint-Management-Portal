
let statusPieChart = null;
let statusBarChart = null;

// Update Complaint Charts
function updateCharts(complaints) {

    const statuses = ["Raised", "Assigned", "In Progress", "Resolved"];

    const counts = statuses.map(status =>
        complaints.filter(c => c.status === status).length
    );

    // Pie Chart
    if (statusPieChart) {
        statusPieChart.destroy();
    }

    statusPieChart = new Chart(
        document.getElementById("statusPieChart"),
        {
            type: "pie",
            data: {
                labels: statuses,
                datasets: [{
                    data: counts,
                    backgroundColor: [
                        "#ff6384",
                        "#ffcd56",
                        "#36a2eb",
                        "#4bc0c0"
                    ]
                }]
            },
            options: {
                responsive: true
            }
        }
    );

    // Bar Graph
    if (statusBarChart) {
        statusBarChart.destroy();
    }

    statusBarChart = new Chart(
        document.getElementById("statusBarChart"),
        {
            type: "line",
            data: {
                labels: statuses,
                datasets: [{
                    label: "Complaint Status Trend",
                    data: counts,
                    backgroundColor: [
                        "#ff6384",
                        "#ffcd56",
                        "#36a2eb",
                        "#4bc0c0"
                    ]
                }]
            },
            options: {
                responsive: true,
                scales: {
                    y: {
                        beginAtZero: true,
                        ticks: {
                            stepSize: 1
                        }
                    }
                }
            }
        }
    );
}


// Load Dashboard
async function loadDashboard() {

    try {
        const response = await fetch("/api/complaints");

        if (!response.ok) {
            throw new Error("Unable to load complaints");
        }

        const complaints = await response.json();

        // Update Charts
        updateCharts(complaints);

        // Dashboard Counts
        document.getElementById("totalCount").textContent =
            complaints.length;

        document.getElementById("unattendedCount").textContent =
            complaints.filter(c => c.status === "Raised").length;

        document.getElementById("progressCount").textContent =
            complaints.filter(c =>
                c.status === "Assigned" ||
                c.status === "In Progress"
            ).length;

        document.getElementById("completedCount").textContent =
            complaints.filter(c => c.status === "Resolved").length;


        // Display Complaint Records
        const table = document.getElementById("complaintTable");
        table.replaceChildren();

        complaints.forEach(c => {

            const row = document.createElement("tr");

            const values = [
                c.id,
                c.name,
                c.department,
                c.equipment,
                c.priority,
                c.status
            ];

            values.forEach(value => {
                const cell = document.createElement("td");
                cell.textContent = value ?? "";
                row.appendChild(cell);
            });


            // Action Column
            const actionCell = document.createElement("td");

            const statusSelect = document.createElement("select");

            ["Raised", "Assigned", "In Progress", "Resolved"].forEach(status => {

                const option = document.createElement("option");
                option.value = status;
                option.textContent = status;

                if (status === c.status) {
                    option.selected = true;
                }

                statusSelect.appendChild(option);
            });

            actionCell.appendChild(statusSelect);

            statusSelect.addEventListener("change", async function () {

                try {
                    const response = await fetch(`/api/complaints/${c.id}/status`, {
                        method: "PUT",
                        headers: {
                            "Content-Type": "application/json"
                        },
                        body: JSON.stringify({
                            status: statusSelect.value
                        })
                    });

                    const result = await response.json();

                    if (!response.ok) {
                        throw new Error(result.message);
                    }

                    alert("Complaint status updated successfully!");
                    loadDashboard();

                } catch (error) {
                    alert("Error: " + error.message);
                }
            });

            row.appendChild(actionCell);


            // Technician Column
            const technicianCell = document.createElement("td");

            const technicianInput = document.createElement("input");
            technicianInput.type = "text";
            technicianInput.placeholder = "Enter technician name";
            technicianInput.value = c.technician || "";

            technicianCell.appendChild(technicianInput);

            row.appendChild(technicianCell);


            // Save Technician
            const saveButton = document.createElement("button");
            saveButton.textContent = "Save";

            saveButton.addEventListener("click", async function () {

                try {
                    const response = await fetch(`/api/complaints/${c.id}/technician`, {
                        method: "PUT",
                        headers: {
                            "Content-Type": "application/json"
                        },
                        body: JSON.stringify({
                            technician: technicianInput.value
                        })
                    });

                    const result = await response.json();

                    if (!response.ok) {
                        throw new Error(result.message);
                    }

                    alert("Technician assigned successfully!");
                    loadDashboard();

                } catch (error) {
                    alert("Error: " + error.message);
                }
            });

            technicianCell.appendChild(saveButton);

            table.appendChild(row);
        });

    } catch (error) {
        console.error(error);
        alert("Unable to load dashboard data.");
    }
}


// Start Dashboard
loadDashboard();


// Search Complaints
document.getElementById("searchComplaint").addEventListener("input", function () {

    const searchValue = this.value.toLowerCase();
    const rows = document.querySelectorAll("#complaintTable tr");

    rows.forEach(function (row) {

        const rowText = row.textContent.toLowerCase();

        if (rowText.includes(searchValue)) {
            row.style.display = "";
        } else {
            row.style.display = "none";
        }
    });
});
async function adminLogout(event) {
    event.preventDefault();

    try {
        const response = await fetch("/api/admin/logout", {
            method: "POST"
        });

        const result = await response.json();

        if (!response.ok) {
            throw new Error(result.message || "Logout failed");
        }

        window.location.href = "home.html";

    } catch (error) {
        alert("Logout failed: " + error.message);
    }
}