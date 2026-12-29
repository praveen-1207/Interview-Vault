"""Practice topics for roles without accessible interview questions."""

ROLES = {
    "AI Engineer": ("model evaluation", "inference APIs", "prompt design"),
    "Android Developer": ("Kotlin coroutines", "Jetpack Compose", "offline storage"),
    "Backend Developer": ("REST API design", "database indexing", "caching"),
    "Business Analyst": ("requirements gathering", "process mapping", "acceptance testing"),
    "Business Intelligence Analyst": ("SQL", "Power BI dashboards", "data modeling"),
    "Cloud Architect": ("network isolation", "disaster recovery", "cloud cost management"),
    "Cloud Engineer": ("Terraform", "cloud networking", "access management"),
    "Cloud Security Engineer": ("least privilege", "audit logging", "configuration monitoring"),
    "Cybersecurity Analyst": ("incident triage", "SIEM alerts", "risk assessment"),
    "Data Analyst": ("SQL joins", "data cleaning", "data visualization"),
    "Data Engineer": ("ETL pipelines", "Apache Spark", "data quality checks"),
    "Data Scientist": ("statistical inference", "feature engineering", "model validation"),
    "DevOps Engineer": ("CI/CD pipelines", "Docker", "infrastructure as code"),
    "Embedded Software Engineer": ("embedded C", "interrupt handling", "real-time scheduling"),
    "Frontend Developer": ("React state management", "web accessibility", "browser performance"),
    "Full Stack Developer": ("TypeScript", "API integration", "relational databases"),
    "Generative AI Engineer": ("retrieval-augmented generation", "LLM evaluation", "vector search"),
    "Java Developer": ("Spring Boot", "Java concurrency", "JVM memory management"),
    "Machine Learning Engineer": ("model training", "feature pipelines", "model serving"),
    "MLOps Engineer": ("model versioning", "deployment automation", "drift detection"),
    "Network Engineer": ("routing", "DNS", "network monitoring"),
    "Platform Engineer": ("Kubernetes", "developer tooling", "service provisioning"),
    "Product Analyst": ("funnel analysis", "A/B testing", "retention metrics"),
    "Product Manager": ("user research", "roadmap prioritization", "product metrics"),
    "Python Developer": ("Python generators", "FastAPI", "automated testing"),
    "QA Automation Engineer": ("test design", "Playwright", "API testing"),
    "Site Reliability Engineer": ("service level objectives", "observability", "incident response"),
    "Software Engineer": ("data structures", "system design", "unit testing"),
    "UX/UI Designer": ("user interviews", "Figma prototyping", "usability testing"),
    "iOS Developer": ("SwiftUI", "Swift concurrency", "memory management"),
}

PROMPTS = (
    "How does {skill} work? Give an example from a {role} project.",
    "What common mistake involving {skill} would you look for during a project review?",
    "How would you measure the impact of {skill} on a recent project?",
    "Describe a trade-off you would consider when planning work involving {skill}.",
    "A project involving {skill} is missing its goals. What would you investigate first and why?",
)


def starter_questions(role: str, topic: str, difficulty: str) -> list[dict]:
    skills = ROLES[role]
    start = {"medium": 1, "hard": 3}.get(difficulty, 0)
    questions = [
        {
            "question": PROMPTS[i].format(skill=skill, role=role),
            "topic": skill,
            "source_id": f"practice:{role}:{skill}:{i}",
            "difficulty": difficulty,
        }
        for i in [*range(start, len(PROMPTS)), *range(start)]
        for skill in skills
    ]
    if topic:
        questions.sort(key=lambda q: topic.casefold() not in q["topic"].casefold())
    return questions
