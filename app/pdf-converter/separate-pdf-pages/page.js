import PDFTool from "../../../components/pdf-converter";

export const metadata = {
  title: "Separate PDF Pages Online | DigiTool",
  description: "Use DigiTool to separate pdf pages online with a simple browser-based PDF utility. Process your PDF documents easily without installing additional software.",
};

export default function Page() {
  return <PDFTool tool="separate-pdf-pages" />;
}
