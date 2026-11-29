import PDFTool from "../../../components/pdf-converter";

export const metadata = {
  title: "Landscape PDF To Portrait Online | DigiTool",
  description: "Use DigiTool to landscape pdf to portrait online with a simple browser-based PDF utility. Process your PDF documents easily without installing additional software.",
};

export default function Page() {
  return <PDFTool tool="landscape-pdf-to-portrait" />;
}
