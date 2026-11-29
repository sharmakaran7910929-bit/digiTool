import PDFTool from "../../../components/pdf-converter";

export const metadata = {
  title: "Split And Merge PDF Online | DigiTool",
  description: "Use DigiTool to split and merge pdf online with a simple browser-based PDF utility. Process your PDF documents easily without installing additional software.",
};

export default function Page() {
  return <PDFTool tool="split-and-merge-pdf" />;
}
