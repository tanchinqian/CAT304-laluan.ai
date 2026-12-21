# Course relationship map

Programme edges describe catalogue membership. Placement is advisory.
Dashed prerequisite edges are unapproved handbook candidates and must not enforce eligibility.
Suggested preparation and assumed placements are project planning estimates.
Synthetic edges are fictional demo assumptions. External resources carry no USM credits.
CLOs are stored on each course; skill mappings depend on the selected career and NLP results.

## Software Engineering

```mermaid
flowchart LR
  programme["Software Engineering"]
  programme --> ncore["core"]
  programme --> nfield_elective["field-elective"]
  ncore --> nCCA101["CCA101 · Programming Fundamentals · 3 credits · Y1S1 · 3 CLOs"]
  ncore --> nCCA102["CCA102 · Computer Organisation · 3 credits · Y1S1 · 3 CLOs"]
  ncore --> nCCA103["CCA103 · Systems Analysis and Design · 3 credits · Y1S2 · 4 CLOs"]
  ncore --> nCKC111["CKC111 · Discrete Structures · 3 credits · Y1S1 · 3 CLOs"]
  ncore --> nCKC112["CKC112 · Object-Oriented Programming · 3 credits · Y1S2 · 3 CLOs"]
  ncore --> nCKS121["CKS121 · Software Requirement · 3 credits · Y1S2 (assumed) · 3 CLOs"]
  ncore --> nCCA201["CCA201 · Operating Systems · 3 credits · Y2S1 · 4 CLOs"]
  ncore --> nCCA202["CCA202 · Database Fundamentals · 3 credits · Y2S1 · 3 CLOs"]
  ncore --> nCKS221["CKS221 · Software Architecture and Design · 3 credits · Y2S1 · 3 CLOs"]
  ncore --> nCKS222["CKS222 · Software Process and Life Cycle · 3 credits · Y2S1 · 3 CLOs"]
  ncore --> nCCA203["CCA203 · Data Communication and Networking · 3 credits · Y2S2 · 3 CLOs"]
  ncore --> nCKS223["CKS223 · Software Construction Design · 3 credits · Y2S2 · 3 CLOs"]
  ncore --> nCKS224["CKS224 · Behavioural Software Engineering · 3 credits · Y2S2 · 3 CLOs"]
  ncore --> nCKS321["CKS321 · Software Construction Evaluation · 3 credits · Y3S1 · 3 CLOs"]
  ncore --> nCKS322["CKS322 · Software Testing · 3 credits · Y3S1 · 3 CLOs"]
  ncore --> nCKS323["CKS323 · Software Quality Assurance · 3 credits · Y3S1 · 3 CLOs"]
  ncore --> nCKS324["CKS324 · Software System Engineering · 3 credits · Y3S1 · 3 CLOs"]
  ncore --> nCKS325["CKS325 · Project Management · 3 credits · Y3S2 (assumed) · 3 CLOs"]
  ncore --> nCKS421["CKS421 · Software Safety and Security · 3 credits · Y4S1 · 3 CLOs"]
  ncore --> nCFS451["CFS451 · Final Year Project: Proposal and Analysis · 3 credits · Y3S2 · 4 CLOs"]
  ncore --> nCFS452["CFS452 · Final Year Project: Implementation · 5 credits · Y4S1 · 4 CLOs"]
  ncore --> nCFS453["CFS453 · Industrial Training · 12 credits · Y4S2 · 5 CLOs"]
  nfield_elective --> nCIC331["CIC331 · Machine Learning · 3 credits · Y3S1 (assumed) · 4 CLOs"]
  nfield_elective --> nCIC332["CIC332 · Natural Language Processing · 3 credits · Y3S2 (assumed) · 3 CLOs"]
  nfield_elective --> nCIC333["CIC333 · Computational Intelligence · 3 credits · Y3S2 (assumed) · 3 CLOs"]
  nfield_elective --> nCIC334["CIC334 · Business Analytics · 3 credits · Y3S2 (assumed) · 3 CLOs"]
  nfield_elective --> nCIC431["CIC431 · Internet of Things · 3 credits · Y4S1 (assumed) · 3 CLOs"]
  nfield_elective --> nCIC432["CIC432 · Computer Vision · 3 credits · Y4S1 (assumed) · 3 CLOs"]
  nfield_elective --> nCNS341["CNS341 · Network and Communication Security · 3 credits · Y3S1 (assumed) · 4 CLOs"]
  nfield_elective --> nCNS342["CNS342 · Network Programming · 3 credits · Y3S2 (assumed) · 4 CLOs"]
  nfield_elective --> nCNS343["CNS343 · Systems Security and Protection · 3 credits · Y3S2 (assumed) · 4 CLOs"]
  nfield_elective --> nCNS344["CNS344 · Routing and Switching · 3 credits · Y3S2 (assumed) · 4 CLOs"]
  nfield_elective --> nCNS441["CNS441 · Digital Forensics · 3 credits · Y4S1 (assumed) · 3 CLOs"]
  nfield_elective --> nCNS442["CNS442 · Computing and Communication Networks · 3 credits · Y4S1 (assumed) · 3 CLOs"]
  nCCA101 -. candidate .-> nCCA202
  nCCA102 -. candidate .-> nCCA202
  nCCA202 -. candidate .-> nCFS451
  nCFS451 -. candidate .-> nCFS452
  nCCA101 -. candidate C .-> nCKC112
  nCCA103 -. candidate .-> nCKS223
  nCKS223 -. candidate .-> nCKS321
```

## Intelligent Computing

```mermaid
flowchart LR
  programme["Intelligent Computing"]
  programme --> ncore["core"]
  programme --> nspecialisation["specialisation"]
  ncore --> nCCA101["CCA101 · Programming Fundamentals · 3 credits · Y1S1 · 3 CLOs"]
  ncore --> nCKC111["CKC111 · Discrete Structures · 3 credits · Y1S1 · 3 CLOs"]
  ncore --> nCKC112["CKC112 · Object-Oriented Programming · 3 credits · Y1S2 · 3 CLOs"]
  ncore --> nCCA102["CCA102 · Computer Organisation · 3 credits · Y1S1 · 3 CLOs"]
  ncore --> nCKC113["CKC113 · Fundamental of Artificial Intelligence · 3 credits · Y1S2 · 3 CLOs"]
  ncore --> nCCA202["CCA202 · Database Fundamentals · 3 credits · Y2S1 · 3 CLOs"]
  ncore --> nCKC211["CKC211 · Foundations of Software Engineering · 3 credits · Y2S1 · 4 CLOs"]
  ncore --> nCCA201["CCA201 · Operating Systems · 3 credits · Y2S1 · 4 CLOs"]
  ncore --> nCKC213["CKC213 · Algorithms and Complexity · 3 credits · Y2S2 · 4 CLOs"]
  ncore --> nCFC453["CFC453 · Industrial Training · 12 credits · Y4S2 · 5 CLOs"]
  ncore --> nCKC411["CKC411 · Social Issues and Professional Practice · 3 credits · Y4S1 · 4 CLOs"]
  ncore --> nCKC314["CKC314 · Parallel and Cloud Computing · 3 credits · Y3S1 · 3 CLOs"]
  ncore --> nCCA103["CCA103 · Systems Analysis and Design · 3 credits · Y1S2 · 4 CLOs"]
  ncore --> nCCA203["CCA203 · Data Communication and Networking · 3 credits · Y2S2 · 3 CLOs"]
  ncore --> nCKC212["CKC212 · Data Structures · 3 credits · Y2S1 · 3 CLOs"]
  ncore --> nCKC214["CKC214 · Introduction to Security · 3 credits · Y2S2 · 3 CLOs"]
  ncore --> nCKC311["CKC311 · Specialised Platform Development · 3 credits · Y3S1 · 3 CLOs"]
  ncore --> nCKC312["CKC312 · Human-Computer Interaction · 3 credits · Y3S1 · 3 CLOs"]
  ncore --> nCKC313["CKC313 · Computer Graphic and Visualisation · 3 credits · Y3S1 · 3 CLOs"]
  ncore --> nCKS325["CKS325 · Project Management · 3 credits · Y3S2 (assumed) · 3 CLOs"]
  ncore --> nCFC451["CFC451 · Final Year Project: Proposal and Analysis · 3 credits · Y3S2 · 4 CLOs"]
  ncore --> nCFC452["CFC452 · Final Year Project: Implementation · 5 credits · Y4S1 · 4 CLOs"]
  nspecialisation --> nCIC333["CIC333 · Computational Intelligence · 3 credits · Y3S2 · 3 CLOs"]
  nspecialisation --> nCIC331["CIC331 · Machine Learning · 3 credits · Y3S1 · 4 CLOs"]
  nspecialisation --> nCIC332["CIC332 · Natural Language Processing · 3 credits · Y3S2 · 3 CLOs"]
  nspecialisation --> nCIC334["CIC334 · Business Analytics · 3 credits · Y3S2 · 3 CLOs"]
  nspecialisation --> nCIC431["CIC431 · Internet of Things · 3 credits · Y4S1 · 3 CLOs"]
  nspecialisation --> nCIC432["CIC432 · Computer Vision · 3 credits · Y4S1 · 3 CLOs"]
  nCCA101 -. candidate .-> nCCA202
  nCCA102 -. candidate .-> nCCA202
  nCCA103 -. candidate .-> nCCA202
  nCCA202 -. candidate .-> nCFC451
  nCFC451 -. candidate .-> nCFC452
  nCCA101 -. candidate C .-> nCKC112
  nCCA103 -. candidate .-> nCKC211
```

## Computing Infrastructure

```mermaid
flowchart LR
  programme["Computing Infrastructure"]
  programme --> ncore["core"]
  programme --> nspecialisation["specialisation"]
  ncore --> nCCA101["CCA101 · Programming Fundamentals · 3 credits · Y1S1 · 3 CLOs"]
  ncore --> nCCA102["CCA102 · Computer Organisation · 3 credits · Y1S1 · 3 CLOs"]
  ncore --> nCCA103["CCA103 · Systems Analysis and Design · 3 credits · Y1S2 · 4 CLOs"]
  ncore --> nCKC111["CKC111 · Discrete Structures · 3 credits · Y1S1 · 3 CLOs"]
  ncore --> nCKC112["CKC112 · Object-Oriented Programming · 3 credits · Y1S2 · 3 CLOs"]
  ncore --> nCKC113["CKC113 · Fundamental of Artificial Intelligence · 3 credits · Y1S2 · 3 CLOs"]
  ncore --> nCCA201["CCA201 · Operating Systems · 3 credits · Y2S1 · 4 CLOs"]
  ncore --> nCCA202["CCA202 · Database Fundamentals · 3 credits · Y2S1 · 3 CLOs"]
  ncore --> nCCA203["CCA203 · Data Communication and Networking · 3 credits · Y2S2 · 3 CLOs"]
  ncore --> nCKC211["CKC211 · Foundations of Software Engineering · 3 credits · Y2S1 · 4 CLOs"]
  ncore --> nCKC212["CKC212 · Data Structures · 3 credits · Y2S1 · 3 CLOs"]
  ncore --> nCKC213["CKC213 · Algorithms and Complexity · 3 credits · Y2S2 · 4 CLOs"]
  ncore --> nCKC214["CKC214 · Introduction to Security · 3 credits · Y2S2 · 3 CLOs"]
  ncore --> nCKC311["CKC311 · Specialised Platform Development · 3 credits · Y3S1 · 3 CLOs"]
  ncore --> nCKC312["CKC312 · Human-Computer Interaction · 3 credits · Y3S1 · 3 CLOs"]
  ncore --> nCKC313["CKC313 · Computer Graphic and Visualisation · 3 credits · Y3S1 · 3 CLOs"]
  ncore --> nCKC314["CKC314 · Parallel and Cloud Computing · 3 credits · Y3S1 · 3 CLOs"]
  ncore --> nCKS325["CKS325 · Project Management · 3 credits · Y3S2 (assumed) · 3 CLOs"]
  ncore --> nCKC411["CKC411 · Social Issues and Professional Practice · 3 credits · Y4S1 · 4 CLOs"]
  ncore --> nCFC451["CFC451 · Final Year Project: Proposal and Analysis · 3 credits · Y3S2 · 4 CLOs"]
  ncore --> nCFC452["CFC452 · Final Year Project: Implementation · 5 credits · Y4S1 · 4 CLOs"]
  ncore --> nCFC453["CFC453 · Industrial Training · 12 credits · Y4S2 · 5 CLOs"]
  nspecialisation --> nCNS341["CNS341 · Network and Communication Security · 3 credits · Y3S1 · 4 CLOs"]
  nspecialisation --> nCNS342["CNS342 · Network Programming · 3 credits · Y3S2 · 4 CLOs"]
  nspecialisation --> nCNS343["CNS343 · Systems Security and Protection · 3 credits · Y3S2 · 4 CLOs"]
  nspecialisation --> nCNS344["CNS344 · Routing and Switching · 3 credits · Y3S2 · 4 CLOs"]
  nspecialisation --> nCNS441["CNS441 · Digital Forensics · 3 credits · Y4S1 · 3 CLOs"]
  nspecialisation --> nCNS442["CNS442 · Computing and Communication Networks · 3 credits · Y4S1 · 3 CLOs"]
```

## Cross-programme planning assumption

Field electives and specialisations may be considered across programmes for planning.
This assumption does not confirm USM registration permission or semester availability.

```mermaid
flowchart LR
  nUS6481002["Software Engineering"]
  nUS6481003["Intelligent Computing"]
  nUS6481004["Computing Infrastructure"]
  nUS6481002 -. 6 candidate courses .-> nUS6481003
  nUS6481002 -. 6 candidate courses .-> nUS6481004
  nUS6481003 -. 12 candidate courses .-> nUS6481002
  nUS6481003 -. 6 candidate courses .-> nUS6481004
  nUS6481004 -. 12 candidate courses .-> nUS6481002
  nUS6481004 -. 6 candidate courses .-> nUS6481003
```

## Suggested preparation

These links are planning suggestions and carry no enforced minimum grade.

```mermaid
flowchart LR
  nCIC331["CIC331 · Machine Learning"]
  nCCA202["CCA202 · Database Fundamentals"]
  nCCA202 -. suggested .-> nCIC331
  nCKC213["CKC213 · Algorithms and Complexity"]
  nCKC213 -. suggested .-> nCIC331
  nCIC333["CIC333 · Computational Intelligence"]
  nCKC113["CKC113 · Fundamental of Artificial Intelligence"]
  nCKC113 -. suggested .-> nCIC333
  nCKC213["CKC213 · Algorithms and Complexity"]
  nCKC213 -. suggested .-> nCIC333
  nCIC334["CIC334 · Business Analytics"]
  nCCA202["CCA202 · Database Fundamentals"]
  nCCA202 -. suggested .-> nCIC334
  nCIC431["CIC431 · Internet of Things"]
  nCKC314["CKC314 · Parallel and Cloud Computing"]
  nCKC314 -. suggested .-> nCIC431
  nCIC432["CIC432 · Computer Vision"]
  nCKC113["CKC113 · Fundamental of Artificial Intelligence"]
  nCKC113 -. suggested .-> nCIC432
  nCNS341["CNS341 · Network and Communication Security"]
  nCKC214["CKC214 · Introduction to Security"]
  nCKC214 -. suggested .-> nCNS341
  nCCA203["CCA203 · Data Communication and Networking"]
  nCCA203 -. suggested .-> nCNS341
  nCNS343["CNS343 · Systems Security and Protection"]
  nCCA201["CCA201 · Operating Systems"]
  nCCA201 -. suggested .-> nCNS343
  nCNS344["CNS344 · Routing and Switching"]
  nCCA203["CCA203 · Data Communication and Networking"]
  nCCA203 -. suggested .-> nCNS344
```

## Synthetic demo courses

```mermaid
flowchart LR
  demo["Synthetic demo courses"]
  demo --> nSYN_WEB201["SYN-WEB201 · Web Application Architecture"]
  demo --> nSYN_MOB301["SYN-MOB301 · Mobile Computing Applications"]
  demo --> nSYN_DATA301["SYN-DATA301 · Data Engineering Systems"]
  demo --> nSYN_DEV301["SYN-DEV301 · Software Deployment Engineering"]
  demo --> nSYN_REL401["SYN-REL401 · Distributed Systems Reliability"]
  demo --> nSYN_ML401["SYN-ML401 · Machine Learning Systems Engineering"]
  demo --> nSYN_API301["SYN-API301 · Service Oriented Application Design"]
  demo --> nSYN_ACC301["SYN-ACC301 · Inclusive Interface Design"]
  demo --> nSYN_DB401["SYN-DB401 · Advanced Database Systems"]
  demo --> nSYN_DIST401["SYN-DIST401 · Event Driven Systems"]
```

## External learning

```mermaid
flowchart LR
  external["External learning"]
  external --> nMIT_OpenCourseWare["MIT OpenCourseWare"]
  nMIT_OpenCourseWare --> nMIT_COMPUTER_SYSTEM_ENGINEERING["Computer System Engineering"]
  external --> nPenn_State["Penn State"]
  nPenn_State --> nPSU_ELEMENTARY_STATISTICS["STAT 200: Elementary Statistics"]
  external --> nMicrosoft_Learn["Microsoft Learn"]
  nMicrosoft_Learn --> nMS_MSTEST_TUTORIAL["Get started with C# and MSTest"]
  external --> nMicrosoft_Learn["Microsoft Learn"]
  nMicrosoft_Learn --> nMS_POWERBI_REPORT_DESIGN["Design effective reports in Power BI"]
  external --> nAgile_Alliance["Agile Alliance"]
  nAgile_Alliance --> nAGILE_ALLIANCE_ESSENTIALS["Agile Essentials"]
  external --> nAndroid_Developers["Android Developers"]
  nAndroid_Developers --> nGOOGLE_ANDROID_COMPOSE["Android Basics with Compose"]
  external --> nMicrosoft_Learn["Microsoft Learn"]
  nMicrosoft_Learn --> nMS_CYBERSECURITY_FUNDAMENTALS["Fundamentals-level security, compliance and identity preparation"]
  external --> nMicrosoft_Learn["Microsoft Learn"]
  nMicrosoft_Learn --> nMS_DEPLOYMENT_PATTERNS["Introduction to deployment patterns"]
  external --> nMicrosoft_Learn["Microsoft Learn"]
  nMicrosoft_Learn --> nMS_DATABASE_OBJECTS["Design and implement database objects with SQL"]
  external --> nMicrosoft_Learn["Microsoft Learn"]
  nMicrosoft_Learn --> nMS_INTRO_TSQL["Introduction to Transact-SQL"]
  external --> nMicrosoft_Learn["Microsoft Learn"]
  nMicrosoft_Learn --> nMS_DATABASE_PERFORMANCE_DESIGN["Explore performance-based database design"]
  external --> nMicrosoft_Learn["Microsoft Learn"]
  nMicrosoft_Learn --> nMS_UX_DESIGN_THINKING["Foundations of user experience and design thinking"]
  external --> nOpenLearn["OpenLearn"]
  nOpenLearn --> nOL_WEB_APPLICATIONS_ARCHITECTURE["An introduction to web applications architecture"]
  external --> nOpenLearn["OpenLearn"]
  nOpenLearn --> nOL_SYSTEMS_ENGINEERING["Systems engineering: Challenging complexity"]
  external --> nArm_Education["Arm Education"]
  nArm_Education --> nARM_EMBEDDED_MICROBIT["Embedded Systems Essentials with Arm: Get Started with the micro:bit"]
  external --> nArm_Education["Arm Education"]
  nArm_Education --> nARM_EMBEDDED_HARDWARE["Embedded Systems Essentials with Arm: Get Practical with Hardware"]
  external --> nMIT_OpenCourseWare["MIT OpenCourseWare"]
  nMIT_OpenCourseWare --> nMIT_INTRO_ALGORITHMS["Introduction to Algorithms"]
  external --> nMIT_OpenCourseWare["MIT OpenCourseWare"]
  nMIT_OpenCourseWare --> nMIT_COMPUTER_GRAPHICS["Computer Graphics"]
  external --> nMicrosoft_Learn["Microsoft Learn"]
  nMicrosoft_Learn --> nMS_DOTNET_MAUI["Build mobile and desktop apps with .NET MAUI"]
  external --> nMicrosoft_Learn["Microsoft Learn"]
  nMicrosoft_Learn --> nMS_SOLUTION_ARCHITECT["Architect solutions for Dynamics 365 and Microsoft Power Platform"]
  external --> nMicrosoft_Learn["Microsoft Learn"]
  nMicrosoft_Learn --> nMS_VECTOR_STORAGE["Implement vector storage in Azure Managed Redis"]
  external --> nMicrosoft_Learn["Microsoft Learn"]
  nMicrosoft_Learn --> nMS_GIT_INTRO["Introduction to Git"]
  external --> nMicrosoft_Learn["Microsoft Learn"]
  nMicrosoft_Learn --> nMS_RELATIONAL_CONCEPTS["Explore fundamental relational data concepts"]
  external --> nMicrosoft_Learn["Microsoft Learn"]
  nMicrosoft_Learn --> nMS_PYTHON_DATA["Explore and analyze data with Python"]
  external --> nOpenLearn["OpenLearn"]
  nOpenLearn --> nOL_CYBER_INTRO["Introduction to cyber security: stay safe online"]
  external --> nCisco_Networking_Academy["Cisco Networking Academy"]
  nCisco_Networking_Academy --> nCISCO_PYTHON_1["Python Essentials 1"]
  external --> nMicrosoft_Learn["Microsoft Learn"]
  nMicrosoft_Learn --> nMS_WEB_INTRO["Get started with web development using Visual Studio Code"]
  external --> nMicrosoft_Learn["Microsoft Learn"]
  nMicrosoft_Learn --> nMS_TSQL_INTRO["Introduction to Transact-SQL"]
  external --> nMicrosoft_Learn["Microsoft Learn"]
  nMicrosoft_Learn --> nMS_GITHUB_INTRO["Introduction to GitHub"]
  external --> nMicrosoft_Learn["Microsoft Learn"]
  nMicrosoft_Learn --> nMS_DEVOPS_INTRO["Introduction to DevOps"]
  external --> nMicrosoft_Learn["Microsoft Learn"]
  nMicrosoft_Learn --> nMS_CLOUD_INTRO["Describe cloud computing"]
  external --> nMicrosoft_Learn["Microsoft Learn"]
  nMicrosoft_Learn --> nMS_AI_CONCEPTS["Introduction to AI concepts"]
  external --> nIBM_SkillsBuild["IBM SkillsBuild"]
  nIBM_SkillsBuild --> nIBM_UX_FUNDAMENTALS["User Experience Design Fundamentals"]
  external --> nCisco_Networking_Academy["Cisco Networking Academy"]
  nCisco_Networking_Academy --> nCISCO_NETWORKING_BASICS["Networking Basics"]
  external --> nKaggle_Learn["Kaggle Learn"]
  nKaggle_Learn --> nKAGGLE_PANDAS["Pandas"]
  external --> nfreeCodeCamp["freeCodeCamp"]
  nfreeCodeCamp --> nFCC_RESPONSIVE_WEB_V9["Responsive Web Design Certification"]
  external --> nMicrosoft_Learn["Microsoft Learn"]
  nMicrosoft_Learn --> nMS_TEST_PLAYWRIGHT["Build your first end-to-end test with Playwright"]
  external --> nMicrosoft_Learn["Microsoft Learn"]
  nMicrosoft_Learn --> nMS_TEST_UNIT_COPILOT["Develop unit tests using GitHub Copilot tools"]
  external --> nMicrosoft_Learn["Microsoft Learn"]
  nMicrosoft_Learn --> nMS_API_ASP_CORE["Create a web API with ASP.NET Core controllers"]
  external --> nMicrosoft_Learn["Microsoft Learn"]
  nMicrosoft_Learn --> nMS_CI_GITHUB_ACTIONS["Learn continuous integration with GitHub Actions"]
  external --> nMicrosoft_Learn["Microsoft Learn"]
  nMicrosoft_Learn --> nMS_CI_DEVOPS_ANALYZE["Analyze DevOps Continuous Planning and Continuous Integration"]
  external --> nMicrosoft_Learn["Microsoft Learn"]
  nMicrosoft_Learn --> nMS_DEPLOY_RELIABILITY["Improve your reliability with modern operations practices: Deployment"]
  external --> nMicrosoft_Learn["Microsoft Learn"]
  nMicrosoft_Learn --> nMS_GITHUB_ACTIONS["Implement GitHub Actions"]
  external --> nMicrosoft_Learn["Microsoft Learn"]
  nMicrosoft_Learn --> nMS_CLOUD_NATIVE_CONTAINERS["Get started with cloud native apps and containerized deployments"]
  external --> nMicrosoft_Learn["Microsoft Learn"]
  nMicrosoft_Learn --> nMS_AZURE_COMPUTE["Describe Azure compute services"]
  external --> nMicrosoft_Learn["Microsoft Learn"]
  nMicrosoft_Learn --> nMS_DOCKER_WEB["Build a containerized web application with Docker"]
  external --> nMicrosoft_Learn["Microsoft Learn"]
  nMicrosoft_Learn --> nMS_AZURE_VM["Introduction to Azure virtual machines"]
  external --> nMicrosoft_Learn["Microsoft Learn"]
  nMicrosoft_Learn --> nMS_DATA_ENGINEERING["Introduction to data engineering on Azure"]
  external --> nMicrosoft_Learn["Microsoft Learn"]
  nMicrosoft_Learn --> nMS_DATA_PIPELINES_DATABRICKS["Design and implement data pipelines with Azure Databricks"]
  external --> nMicrosoft_Learn["Microsoft Learn"]
  nMicrosoft_Learn --> nMS_DATAFLOWS_FABRIC["Ingest data with Dataflows Gen2 in Microsoft Fabric"]
  external --> nMicrosoft_Learn["Microsoft Learn"]
  nMicrosoft_Learn --> nMS_WAREHOUSE_LOAD["Load data into a Microsoft Fabric data warehouse"]
  external --> nMicrosoft_Learn["Microsoft Learn"]
  nMicrosoft_Learn --> nMS_FABRIC_CICD["Implement continuous integration and continuous delivery in Microsoft Fabric"]
  external --> nMicrosoft_Learn["Microsoft Learn"]
  nMicrosoft_Learn --> nMS_ML_FUNDAMENTALS["Introduction to machine learning concepts"]
  external --> nGoogle_for_Developers["Google for Developers"]
  nGoogle_for_Developers --> nGOOGLE_ML_CRASH["Machine Learning Crash Course"]
  external --> nOpenLearn["OpenLearn"]
  nOpenLearn --> nOPENLEARN_DATA_SUMMARIES["Exploring data: Graphs and numerical summaries"]
  external --> nOpenLearn["OpenLearn"]
  nOpenLearn --> nOL_COMPUTER_SYSTEMS["An introduction to computers and computer systems"]
  external --> nOpenLearn["OpenLearn"]
  nOpenLearn --> nOL_DIGITAL_FORENSICS["Digital forensics"]
  external --> nOpenLearn["OpenLearn"]
  nOpenLearn --> nOL_SOFTWARE_APPROACHES["Approaches to software development"]
  external --> nOpenLearn["OpenLearn"]
  nOpenLearn --> nOL_ENTERPRISE_SOFTWARE["Software development for enterprise systems"]
  external --> nMicrosoft_Learn["Microsoft Learn"]
  nMicrosoft_Learn --> nMS_PLATFORM_ARCHITECTURE["Design Secure and Scalable Platform Architectures"]
  external --> nOpenLearn["OpenLearn"]
  nOpenLearn --> nOL_BAYESIAN_STATISTICS["Bayesian statistics"]
  external --> nOpenLearn["OpenLearn"]
  nOpenLearn --> nOL_MEDICAL_STATISTICS["Medical statistics"]
  external --> nMicrosoft_Learn["Microsoft Learn"]
  nMicrosoft_Learn --> nMS_NLP_TENSORFLOW["Introduction to natural language processing with TensorFlow"]
  external --> nMicrosoft_Learn["Microsoft Learn"]
  nMicrosoft_Learn --> nMS_LANGUAGE_MODELS_DATABRICKS["Get started with language models in Azure Databricks"]
  external --> nOpenLearn["OpenLearn"]
  nOpenLearn --> nOL_COMPUTATIONAL_THINKING["Introduction to computational thinking"]
```
