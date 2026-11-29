import PDFTool from "../../../components/pdf-converter";

export const metadata = {
  title: "Join PDF Files Online | DigiTool",
  description: "Use DigiTool to join pdf files online with a simple browser-based PDF utility. Process your PDF documents easily without installing additional software.",
};

export default function Page() {
  return <PDFTool tool="join-pdf-files" />;
}
