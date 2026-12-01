"use client";

import Heading from "@/app/components/typography/Heading";
import Subheading from "@/app/components/typography/Subheading";
import { api } from "@/lib/flask-api/client";
import { useState, useEffect } from "react";
import { useRouter } from 'next/navigation';


export default function Test() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState<
    Record<string, string | number>
  >({});
  const [quarters, setQuarters] = useState<{ id: number; quarter: number; year: number }[]>([]);
  const [quarterId, setQuarterId] = useState("");
  const [quarterError, setQuarterError] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState("");
  const [rateError, setRateError] = useState("");
  const [timelinessError, setTimelinessError] = useState("");

  const data_items = [
    { key: "training", label: "Title of training conducted", type: "text" },
    { key: "venue", label: "Place/Venue", type: "text" },
    { key: "date_from", label: "Date start", type: "date" },
    { key: "date_to", label: "Date end", type: "date" },
    { key: "duration", label: "Duration", type: "text" },
    {
      key: "num_persons_trained",
      label: "Number of persons trained",
      type: "text",
    },
    {
      key: "weight_persons_trained",
      label: "Number of persons trained weighted by length of training",
      type: "text",
    },
    {
      key: "num_trainees_surveyed",
      label: "Number of trainees surveyed",
      type: "text",
    },
    {
      key: "num_clients_rate",
      label: "Number of clients who rate the training course as",
      type: "text",
    },
    { key: "5_rate", label: "5 (Best)", type: "text" },
    { key: "4_rate", label: "4 (Better)", type: "text" },
    { key: "3_rate", label: "3 (Good)", type: "text" },
    { key: "2_rate", label: "2 (Fair)", type: "text" },
    { key: "1_rate", label: "1 (Poor)", type: "text" },
    {
      key: "num_clients_timeliness",
      label: "Number of clients who rate the timeliness of service delivery as",
      type: "text",
    },
    { key: "5_timeliness", label: "5 (Best)", type: "text" },
    { key: "4_timeliness", label: "4 (Better)", type: "text" },
    { key: "3_timeliness", label: "3 (Good)", type: "text" },
    { key: "2_timeliness", label: "2 (Fair)", type: "text" },
    { key: "1_timeliness", label: "1 (Poor)", type: "text" },
    {
      key: "support_file_path",
      label: "Upload supporting documents",
      type: "upload",
    },
  ];

  useEffect(() => {
    let active = true;
    api<typeof quarters>("/quarters")
      .then((options) => {
        if (active) {
          setQuarters(options);
          if (!options.length) setQuarterError("No reporting quarters are configured.");
        }
      })
      .catch((error) => { if (active) setQuarterError(error.message); });
    return () => { active = false; };
  }, []);

  async function submitForm() {
    try {
      setLoading(true);
      if (!quarterId || error || rateError || timelinessError) {
        alert("Please fix the validation errors before submitting.");
        return;
      }

      const body = new FormData();
      body.set("details", JSON.stringify({ ...formData, quarter_id: quarterId }));
      if (file) body.set("file", file);
      await api<{ id: number }>("/forms/training", { method: "POST", body });

      alert("Form submitted successfully!");
      router.push('/verify');
    } catch (error) {
      alert(error instanceof Error ? error.message : "Error submitting form!");
    } finally {
      setLoading(false);
    }
  }

  const handleChange = (key: string, value: string) => {
    setFormData((prev) => {
      const updated = { ...prev, [key]: value };

      const sumFields = (fields: string[]) =>
        fields.reduce(
          (sum, k) => sum + (parseInt(String(updated[k] || 0), 10) || 0),
          0
        );

      const rateFields = ["5_rate", "4_rate", "3_rate", "2_rate", "1_rate"];
      const timelinessFields = [
        "5_timeliness",
        "4_timeliness",
        "3_timeliness",
        "2_timeliness",
        "1_timeliness",
      ];

      if (rateFields.includes(key) || key === "num_clients_rate") {
        const rateSum = sumFields(rateFields);
        const expected = parseInt(String(updated["num_clients_rate"] || 0), 10) || 0;
        if (rateSum !== expected) {
          setRateError(
            "Sum of ratings must equal Number of clients who rate the training course as"
          );
        } else {
          setRateError("");
        }
      }

      if (timelinessFields.includes(key) || key === "num_clients_timeliness") {
        const timeSum = sumFields(timelinessFields);
        const expected =
          parseInt(String(updated["num_clients_timeliness"] || 0), 10) || 0;
        if (timeSum !== expected) {
          setTimelinessError(
            "Sum of timeliness ratings must equal Number of clients who rate the timeliness of service delivery as"
          );
        } else {
          setTimelinessError("");
        }
      }

      return updated;
    });
  };

  useEffect(() => {
    const duration = parseInt(String(formData["duration"] || 0), 10);
    const numPersonsTrained = parseInt(
      String(formData["num_persons_trained"] || 0),
      10
    );

    let weight = 0;
    if (duration === 1) {
      weight = 1.0;
    } else if (duration === 2) {
      weight = 1.25;
    } else if (duration === 3 || duration === 4) {
      weight = 1.5;
    } else if (duration >= 5) {
      weight = 2.0;
    }

    const productWeight = isNaN(numPersonsTrained)
      ? 0
      : numPersonsTrained * weight;

    setFormData((prev) => ({
      ...prev,
      num_clients_rate: numPersonsTrained,
      num_clients_timeliness: numPersonsTrained,
      num_trainees_surveyed: numPersonsTrained,
      weight_persons_trained: productWeight,
    }));
  }, [formData["num_persons_trained"], formData["duration"]]);

  useEffect(() => {
    if (formData.date_from && formData.date_to) {
      const start = new Date(formData.date_from);
      const end = new Date(formData.date_to);

      if (!isNaN(start.getTime()) && !isNaN(end.getTime()) && end >= start) {
        const timeDiff = end.getTime() - start.getTime();
        const daysDiff = Math.ceil(timeDiff / (1000 * 60 * 60 * 24)) + 1; // inclusive
        setFormData((prev) => ({
          ...prev,
          duration: `${daysDiff}`,
        }));
      } else {
        setFormData((prev) => ({
          ...prev,
          duration: "",
        }));
      }
    }
  }, [formData.date_from, formData.date_to]);
  return (
    <div className="flex flex-col gap-5 p-10 bg-white rounded-lg shadow-md">
      <div className="breadcrumbs text-sm">
        <ul>
          <li>
            <a>Home</a>
          </li>
          <li>
            <a>Submit Documents</a>
          </li>
          <li>A.1 A.2 A.3</li>
        </ul>
      </div>

      <div className="flex flex-col">
        <Heading>A.1 Form</Heading>
        <Subheading>
          <ul>
            <li>Training activities implemented</li>
            <li>Beneficiaries/Community/Population served</li>
            <li>Beneficiary program rating</li>
            <li>Beneficiary program timeliness rating</li>
          </ul>
        </Subheading>
      </div>

      <div className="flex flex-col gap-4">
        <form>
          <fieldset className="fieldset">
            <label htmlFor="reporting-quarter" className="fieldset-legend">Reporting quarter</label>
            <select
              id="reporting-quarter"
              className="select select-bordered"
              value={quarterId}
              onChange={(event) => setQuarterId(event.target.value)}
              required
            >
              <option value="" disabled>Choose a reporting quarter</option>
              {quarters.map(({ id, quarter, year }) => (
                <option key={id} value={id}>Q{quarter} {year}</option>
              ))}
            </select>
            {quarterError && <p role="alert">{quarterError}</p>}
          </fieldset>
          {data_items.map((item) => {
            const value = formData[item.key] || "";
            const renderField = () => {
              switch (item.type) {
                case "text":
                  const rateKeys = [
                    "5_rate",
                    "4_rate",
                    "3_rate",
                    "2_rate",
                    "1_rate",
                  ];
                  const timelinessKeys = [
                    "5_timeliness",
                    "4_timeliness",
                    "3_timeliness",
                    "2_timeliness",
                    "1_timeliness",
                  ];

                  const isRateGroup = rateKeys.includes(item.key);
                  const isTimelinessGroup = timelinessKeys.includes(item.key);

                  const isLastRate = item.key === "1_rate";
                  const isLastTimeliness = item.key === "1_timeliness";

                  return (
                    <fieldset className="fieldset" key={item.key}>
                      <legend className="fieldset-legend">{item.label}</legend>

                      <input
                        type={item.type}
                        className="input input-neutral border"
                        value={value}
                        onChange={(e) => handleChange(item.key, e.target.value)}
                        placeholder="Type here"
                      />

                      {/* Grouped error display */}
                      {isLastRate && rateError && (
                        <p className="text-red-500 text-sm font-semibold">
                          {rateError}
                        </p>
                      )}

                      {isLastTimeliness && timelinessError && (
                        <p className="text-red-500 text-sm font-semibold">
                          {timelinessError}
                        </p>
                      )}
                    </fieldset>
                  );

                case "date":
                  return (
                    <fieldset className="fieldset" key={item.key}>
                      <legend className="fieldset-legend">{item.label}</legend>
                      <input
                        type={item.type}
                        className="input input-neutral border"
                        value={value}
                        onChange={(e) => handleChange(item.key, e.target.value)}
                        placeholder="Type here"
                      />
                    </fieldset>
                  );
                case "long text":
                  return (
                    <fieldset className="fieldset" key={item.key}>
                      <legend className="fieldset-legend">{item.label}</legend>
                      <textarea
                        className="textarea textarea-neutral border"
                        value={value}
                        onChange={(e) => handleChange(item.key, e.target.value)}
                        placeholder="Type here"
                      ></textarea>
                    </fieldset>
                  );
                case "upload":
                  return (
                    <fieldset className="fieldset" key={item.key}>
                      <legend className="fieldset-legend">{item.label}</legend>
                      <input
                        type="file"
                        className="file-input file-input-neutral"
                        onChange={(e) => {
                          const selectedFile = e.target.files?.[0] || null;
                          setFile(selectedFile);
                        }}
                      />
                    </fieldset>
                  );
                default:
                  return null;
              }
            };
            return renderField();
          })}
        </form>
      </div>

      <div>
        <button
          className={`btn btn-primary ${loading ? "btn-disabled" : ""}`}
          onClick={submitForm}
          disabled={loading || !quarterId}
          type="button"
        >
          {loading ? "Submitting..." : "Submit"}
        </button>
      </div>
    </div>
  );
}
