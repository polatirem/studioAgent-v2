const { renderJamaGraphicalAbstractSvg } = require('./src/render/jama-graphical-abstract-svg');
const mockArtifact = {
  artifactType: 'jama-graphical-abstract',
  provenance: { sourceHash: 'abcdef1234567890' },
  content: {
    header: {
      journalName: 'JAMA Cardiology',
      studyTypeAndTitle: 'RCT: Alerting Clinicians to 1-Year Mortality Risk in Patients Hospitalized With Heart Failure'
    },
    population: {
      heading: 'POPULATION',
      topText: '1540 Men, 1584 Women',
      iconConcept: 'bed',
      bottomText: 'Adults ≥18 y hospitalized with heart failure\nMedian age. 77 y'
    },
    settingsLocations: {
      heading: 'SETTINGS / LOCATIONS',
      iconConcept: 'hospital',
      text: 'Yale New Haven Health System, Connecticut'
    },
    intervention: {
      heading: 'INTERVENTION',
      subText: '3124 Participants randomized',
      groups: [
        { iconConcept: 'warning', name: '1590 Alert intervention', description: 'Alert with patient\'s predicted 1-y mortality displayed in the electronic health record order entry' },
        { iconConcept: 'check', name: '1534 Usual care', description: 'No alert displayed' }
      ]
    },
    primaryOutcome: {
      heading: 'PRIMARY OUTCOME',
      text: 'Composite outcome including 30-d hospital readmission or 1-y all-cause mortality, as ascertained by review of the electronic health record within the Yale New Haven Health System'
    },
    findings: {
      heading: 'FINDINGS',
      summaryText: 'There was no significant difference between the alert intervention and usual-care groups in proportion of participants with the composite primary outcome of 30-d readmission or 1-y mortality',
      chart: {
        chartTitle: 'Proportion of participants with the primary outcome',
        type: 'donut',
        groups: [
          { label: 'Alert intervention', value: 38.9, displayValue: '38.9%', bottomText: '619 of 1590 Participants', colorTheme: 'red' },
          { label: 'Usual care', value: 39.3, displayValue: '39.3%', bottomText: '603 of 1534 Participants', colorTheme: 'red' }
        ]
      },
      bottomText: 'P value for comparison .82'
    },
    sourceReferences: ['Ahmad T, Desai NR, Yamamoto Y, et al. Alerting clinicians to 1-year mortality risk in patients hospitalized with heart failure...']
  }
};
renderJamaGraphicalAbstractSvg(mockArtifact, './outputs');
console.log('Mock generated');
