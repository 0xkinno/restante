// Sourced market facts. Every number here was read on the linked page; a row with no source is dropped.
export const MARKET = [
  { claim: "Nigeria's national grid collapses and disturbances in 2024", value: "12", source: "The Guardian Nigeria, timeline of 2024 collapses", url: "https://guardian.ng/?p=2492578" },
  { claim: "Minimum daily supply promised to the lowest tariff band (Band E); Band D is 8 hours", value: "4 hours", source: "NERC, electricity tariffs FAQ (service bands A to E)", url: "https://nerc.gov.ng/faq/electricity-tariffs" },
  { claim: "Power outages a Nigerian firm sees in a typical month (2014 survey)", value: "32.8", source: "World Bank Enterprise Surveys, via Our World in Data", url: "https://ourworldindata.org/grapher/power-outages-in-firms-per-month" },
  { claim: "Share of people in Sub-Saharan Africa using mobile internet (2025)", value: "25%", source: "GSMA, State of Mobile Internet Connectivity 2025", url: "https://www.gsma.com/somic/wp-content/uploads/2025/09/The-State-of-Mobile-Internet-Connectivity-2025-Overview-Report.pdf" },
  { claim: "Average cost of sending $200 to Sub-Saharan Africa (Q1 2025); global average 6.49%", value: "close to 9%", source: "UN DESA policy brief; World Bank Remittance Prices Worldwide Q1 2025", url: "https://remittanceprices.worldbank.org/sites/default/files/rpw_main_report_and_annex_q125_1_0.pdf" },
] as const;
