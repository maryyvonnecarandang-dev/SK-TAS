<h1 align="center"> SK-TAS </h1>
<h2 align="center"> Sanggunian ng Kabataan Transparency and Accountability System </h2>

A web-based information system designed to support transparency in Sangguniang Kabataan (SK) projects and financial records. It provides a public portal for viewing projects, budget summaries, recorded expenses, and community suggestions. Authorized SK officers can manage project and financial information, while residents can participate through suggestions, voting, and project feedback.

---

## Problem Statement
A lack of accessible information about local SK projects and spending can make it difficult for residents to understand how youth funds are allocated and used. Without a convenient way to review project records, expenses, and supporting receipts, the community may have limited visibility into project implementation and financial activity.

SK-TAS addresses this concern by providing a central platform where the public can review available project and budget information, while authorized officers maintain records and support community participation.

---

## Objectives
1. **Promote financial transparency** by making project budgets, recorded expenses, budget summaries, and available receipt records accessible through the system.
2. **Support project monitoring** by providing a public project listing and project detail information.
3. **Encourage community participation** through resident suggestions, voting, and project feedback.
4. **Strengthen accountability** through role-based access, officer account management, and audit records.
5. **Assist financial monitoring** by summarizing budget utilization and identifying configured expense or budget anomalies.

---

## Target Users
| User | System access / purpose |
|---|---|
| **Residents** | Browse public projects and suggestions; submit suggestions, vote, and provide project feedback after logging in. |
| **SK Chairperson** | Manage projects, manage officer accounts, review suggestions, view audit records, and access financial anomaly information. |
| **SK Treasurer** | Record and manage expenses, upload receipts, and access budget and financial information. |
| **SK Secretary** | Access permitted financial reports, expense records, receipts, and project feedback information. |
| **SK Kagawad** | Access the officer dashboard according to assigned role permissions. |

---

## Main Features
- Public transparency
    - Browse SK projects and view individual project information.
    - View overall budget summaries: allocated budget, recorded expenses, remaining funds, and utilization.
    - View project-level budget summaries and recorded expenditures.
    - View approved community suggestions and public suggestion vote counts.
    - View project feedback summaries.

- Account and access management
    - Resident registration and login.
    - Role-based authorization for residents and SK officers.
    - Chairperson-managed officer account creation and account status updates.
    - Password hashing using BCrypt.
    - Session-version checking and session revocation support.

- Project and financial management
    - Chairperson-controlled project creation, updating, and deletion.
    - Treasurer-controlled expense creation, updating, and deletion.
    - Expense validation against the related project's available budget.
    - Receipt upload and authorized receipt retrieval/download.
    - Audit records for selected administrative and financial actions.

- Community participation
    - Resident-submitted project suggestions.
    - Chairperson review of suggestions, including approval or rejection.
    - Resident voting on suggestions; the database prevents duplicate votes by the same resident on the same suggestion.
    - Resident project ratings and written feedback, with one feedback record per resident per project.

- Monitoring and reporting
    - Budget summary and project budget utilization calculations.
    - Financial anomaly checks implemented in `BudgetAnomalyService`, including high budget utilization, large expenses, duplicate expenses, and missing receipts.
    - Financial report page and officer dashboard.

---

##  Technology Stack
| Area | Technology | Purpose |
|---|---|---|
| Backend language | Java 25 | Application logic |
| Backend framework | Spring Boot 4.1.2 | Web application and REST API |
| Data persistence | Spring Data JPA / Hibernate | Database access and entity mapping |
| Security | Spring Security | Authentication and role-based authorization |
| Database | MySQL | Persistent application data |
| Frontend | HTML5, CSS3, JavaScript | User interface and browser-side behavior |
| Build tool | Maven Wrapper | Dependency management and application build |
| Password hashing | BCrypt | Password hash storage |

---

## System Architecture
The frontend is packaged into the Spring Boot application's static resources during the Maven build. Browser interactions call backend REST endpoints. Controllers handle HTTP requests, services contain application operations, repositories communicate with MySQL, and model classes represent persisted data.

```mermaid
flowchart TD
    A[Resident / SK Officer] --> B[HTML, CSS and JavaScript Frontend]
    B --> C[Spring Boot REST Controllers]
    C --> D[Service Layer]
    D --> E[Spring Data JPA Repositories]
    E --> F[(MySQL Database)]
    D --> G[Security and Validation]
    G --> C
```

### Main application layers
| Layer | Source directory | Responsibility |
|---|---|---|
| Controllers | `sktas/src/main/java/com/skrrt/sktas/controller/` | Expose REST endpoints |
| Services | `sktas/src/main/java/com/skrrt/sktas/service/` | Handle application operations and business rules |
| Repositories | `sktas/src/main/java/com/skrrt/sktas/repository/` | Access persisted records |
| Models | `sktas/src/main/java/com/skrrt/sktas/model/` | Define database entities and role/status enums |
| DTOs | `sktas/src/main/java/com/skrrt/sktas/dto/` | Carry request and response data |
| Configuration / Security | `sktas/src/main/java/com/skrrt/sktas/config/` and `security/` | Configure application security and sessions |
| Frontend | `frontend/` | HTML pages, stylesheets, and JavaScript |

---

## Object-Oriented Programming Concepts

| OOP concept | Example in this project |
|---|---|
| **Encapsulation** | Model classes such as `User`, `Project`, and `Expense` keep fields private and expose access through getters and setters. |
| **Abstraction** | Controllers, services, and repositories separate HTTP handling, application operations, and data access. Repository users can call data-access operations without managing SQL details directly. |
| **Inheritance** | `SktasUserDetails` extends Spring Security's `User` class. Repository interfaces extend Spring Data JPA repository interfaces to inherit standard data-access operations. |
| **Polymorphism** | `CustomUserDetailsService` implements Spring Security's `UserDetailsService` contract and provides its `loadUserByUsername` implementation. `ChairpersonInitializer` implements `CommandLineRunner` and provides its `run` implementation. |

### Class relationship diagram
```mermaid
classDiagram
    class User {
      -Long userId
      -String fullName
      -String email
      -String passwordHash
      -Role role
      -boolean enabled
      +getFullName()
      +getEmail()
      +getRole()
      +setEnabled(boolean)
    }
    class Project {
      -Long projectId
      -String projectName
      -String description
      -BigDecimal allocatedBudget
      -String status
    }
    class Expense {
      -Long expenseId
      -String expenseName
      -BigDecimal amount
      -LocalDate expenseDate
    }
    class Receipt {
      -Long receiptId
      -String fileName
      -String contentType
      -Long fileSize
    }
    class Suggestion {
      -Long suggestionId
      -String title
      -String description
      -SuggestionStatus status
    }
    class SuggestionVote
    class Feedback
    class AuditLog
    class Role {
      <<enumeration>>
      CHAIRPERSON
      TREASURER
      SECRETARY
      KAGAWAD
      RESIDENT
    }
    User --> Role
    Project "1" --> "many" Expense
    Expense "1" --> "many" Receipt
    User "1" --> "many" Suggestion
    Suggestion "1" --> "many" SuggestionVote
    User "1" --> "many" SuggestionVote
    Project "1" --> "many" Feedback
    User "1" --> "many" Feedback
    User "1" --> "many" AuditLog
```

### Use case overview

```mermaid
flowchart LR
    Resident([Resident])
    Chairperson([SK Chairperson])
    Treasurer([SK Treasurer])
    Secretary([SK Secretary])
    Kagawad([SK Kagawad])

    PublicPortal[Browse projects and budgets]
    Community[Submit suggestions, vote and give feedback]
    ProjectAdmin[Manage projects and officers]
    Review[Review suggestions and view audit records]
    Finance[Manage expenses and receipts]
    Reports[View financial reports and anomalies]
    Dashboard[Open officer dashboard]

    Resident --> PublicPortal
    Resident --> Community
    Chairperson --> PublicPortal
    Chairperson --> ProjectAdmin
    Chairperson --> Review
    Chairperson --> Reports
    Treasurer --> PublicPortal
    Treasurer --> Finance
    Treasurer --> Reports
    Secretary --> PublicPortal
    Secretary --> Reports
    Kagawad --> Dashboard
    Chairperson --> Dashboard
    Treasurer --> Dashboard
    Secretary --> Dashboard
```

### Example sequence: viewing the public budget summary

```mermaid
sequenceDiagram
    actor Visitor
    participant UI as Public Portal
    participant API as BudgetController
    participant Repo as ProjectRepository / ExpenseRepository
    participant DB as MySQL

    Visitor->>UI: Open public portal
    UI->>API: GET /api/budgets/summary
    API->>Repo: Request allocated budget and total expenses
    Repo->>DB: Execute aggregate queries
    DB-->>Repo: Return totals
    Repo-->>API: Return budget and expense amounts
    API-->>UI: Return summary and utilization
    UI-->>Visitor: Display budget overview
```

---

## Database Overview

| Table | Purpose |
|---|---|
| `users` | Resident and officer accounts, roles, and account status |
| `projects` | Project details, allocated budgets, and statuses |
| `expenses` | Expense records associated with projects |
| `receipts` | Uploaded receipt metadata and file data |
| `suggestions` | Resident suggestions and review status |
| `suggestion_votes` | Resident votes on suggestions |
| `feedback` | Resident ratings and comments for projects |
| `audit_logs` | Records of selected system actions |

---


## Screenshots
<img width="2048" height="1250" alt="b9a85cfe-2d69-44a8-9f9a-a58209abee71" src="https://github.com/user-attachments/assets/19c06b72-47fa-4110-bfbd-d3195b5e41d4" />
<img width="2048" height="1248" alt="6845d5d1-e407-4dfc-8dbb-8243e2322d83" src="https://github.com/user-attachments/assets/068c76b1-bb14-4ef0-9f64-fcb4c87b18d6" />
<img width="2048" height="1247" alt="2465e473-750d-4448-95e0-3ee1edc15b3f" src="https://github.com/user-attachments/assets/7d98c95b-91ca-4aac-987e-d6e948240a63" />


## Known Limitations
- **Manual Receipt Verification:** Uploaded receipts require manual review by authorized officers and
the public, as automated optical character recognition (OCR) or BIR receipt validation is not yet
integrated.
- **Local / Single-Barangay Scope:** The current architecture is tailored for a single barangay SK
council rather than multi-barangay federation aggregation.
- **Offline / Local Deployment Constraints:** Depending on the deployment setup, real-time public
access requires hosting the application on an accessible local or cloud server.

---

## Future Improvements
- **SMS and Email Notifications:** Alert registered youth and residents whenever new projects are
published, budgets are updated, or community feedback receives an official reply.
- **Mobile Application Support:** Extend the public transparency portal to Android and iOS devices
for wider youth accessibility

---

## Team Members
| Member | Role |
|---|---|
| **Carandang, Mary Yvonne C.** | Project Leader, Documentation |
| **Carro, John Kristian Shine D.** | Main Programmer |
| **Deblois, Brian** | Documentation |
| **Dorado, John Leonard** | Frontend |

---

## Contributors
Developed by the SK-TAS project team:
- Carandang, Mary Yvonne C.
- Carro, John Kristian Shine D.
- Deblois, Brian Eric C.
- Dorado, John Leonard S.

---

<h3 align = "center"> ~ Promoting Transparency. Strengthening Accountability. Empowering Communities. ~ </h3>
<h1 align="center"> - SK-TAS - </h1>
