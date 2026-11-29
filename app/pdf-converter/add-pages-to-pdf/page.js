import PDFTool from "../../../components/pdf-converter";

export const metadata = {
  title: "Add Pages To PDF Online | DigiTool",
  description: "Use DigiTool to add pages to pdf online with a simple browser-based PDF utility. Process your PDF documents easily without installing additional software.",
};

export default function Page() {
  return <PDFTool tool="add-pages-to-pdf" />;
}
