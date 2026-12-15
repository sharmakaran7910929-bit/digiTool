import transporter from "./mailer";

function escapeHtml(value){
    if(value == null || value == undefined) return '-'

    return String(value).replace(/[&<>"']/g, (char)=> {
        const entities = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    };

    return entities[char]
    })
}

export async function captureActivity(activity){
    try{
        const {
            tool,
            event,
            country,
            ip,
            timezone,
            localTime,
            browser,
            os,
            conversion,
            status,
            error_desc,
            page,
            referrer
        } = activity

        const recipient = process.env.EMAIL_USER;

const subject = event === "page_visit"
    ? `DigiTool - Page Visit - ${page}`
    : `${tool} - ${status}`;


         const details = [
      ["Tool", tool],
      ["Event", event],
      ["Status", status],
      ["Country", country],
      ["IP Address", ip],
      ["Timezone", timezone],
      ["Visitor Local Time", localTime],
      ["Browser", browser],
      ["Operating System", os],
      ["Conversion", conversion],
      ["Error Details", error_desc],
       ["Page Visited", page],
    ["Referrer", referrer],
    ];

     const rows = details
      .map(
        ([label, value]) => `
          <tr>
            <td style="padding:9px;border:1px solid #ddd;font-weight:bold;">
              ${escapeHtml(label)}
            </td>
            <td style="padding:9px;border:1px solid #ddd;">
              ${escapeHtml(value)}
            </td>
          </tr>
        `
      )
      .join("");

       await transporter.sendMail({
      from: process.env.EMAIL_USER,
      to: recipient,
      subject,
      html: `
        <div style="font-family:Arial,sans-serif;max-width:650px;">
          <h2>DigitalTool Activity Alert</h2>

          <table style="width:100%;border-collapse:collapse;">
            ${rows}
          </table>

          <p style="margin-top:20px;color:#777;font-size:12px;">
            This is an automated activity notification from DigitalTool.
          </p>
        </div>
      `,
    });
return true;
    }catch (error) {
    // Email errors must never affect the user's tool operation.
    console.error("Activity email failed:", error.message);
        return false;

  }
}