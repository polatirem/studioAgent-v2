require("dotenv").config();
const { compile } = require('./src/pipeline');
const fs = require('node:fs');

async function runTest() {
  const sourceText = `
# How AI is Changing Education
A recent study looked into the impact of LLMs on teaching methods across 10 universities.
We surveyed 500 teachers and 2000 students.

## Key Concepts
- Personalized Learning: Algorithms adapting to student pacing.
- Automated Grading: AI used to quickly process multiple choice and short answers.

## Findings
When comparing traditional classrooms with AI-assisted classrooms, the AI-assisted ones saw a 22% increase in average student grades. 78% of students reported higher satisfaction.

## Future Outlook
Institutions plan to integrate more AI tools over the next 5 years.
`;
  
  fs.writeFileSync('test.md', sourceText, 'utf8');

  console.log('Starting compilation...');
  try {
    const result = await compile({
       sourcePath: 'test.md', 
       outDir: './outputs', 
       artifactTypes: ['jama-graphical-abstract'],
       useCritic: false
    });
    console.log('SUCCESS!');
  } catch (err) {
    console.error('Compilation error:', err);
  }
}
runTest();
