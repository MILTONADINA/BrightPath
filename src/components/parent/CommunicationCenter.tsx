import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { MessageSquare, Send, Phone, Mail, MessageCircle, Clock, CheckCircle } from "lucide-react";

export function CommunicationCenter() {
  const [selectedStudent, setSelectedStudent] = useState<string>("");
  const [newMessage, setNewMessage] = useState("");

  // Mock data for demonstration
  const mockStudents = [
    { id: "1", name: "John Kamau", class: "Form 1 East", admissionNumber: "2024/001" },
    { id: "2", name: "Sarah Wanjiku", class: "Form 2 West", admissionNumber: "2024/002" },
  ];

  const mockMessages = [
    {
      id: "1",
      type: "sms",
      content: "Reminder: Parent-teacher meeting tomorrow at 2:00 PM",
      timestamp: "2024-01-15 10:30 AM",
      status: "sent",
      sender: "School Administration",
    },
    {
      id: "2",
      type: "email",
      content: "Your child's progress report is ready for review",
      timestamp: "2024-01-14 3:45 PM",
      status: "delivered",
      sender: "Academic Office",
    },
    {
      id: "3",
      type: "whatsapp",
      content: "Fee payment reminder: Outstanding balance of KES 15,000",
      timestamp: "2024-01-13 9:15 AM",
      status: "read",
      sender: "Finance Office",
    },
    {
      id: "4",
      type: "sms",
      content: "School will be closed on Friday for maintenance",
      timestamp: "2024-01-12 2:20 PM",
      status: "sent",
      sender: "School Administration",
    },
  ];

  const getMessageIcon = (type: string) => {
    switch (type) {
      case "sms":
        return <Phone className="h-4 w-4 text-blue-500" />;
      case "email":
        return <Mail className="h-4 w-4 text-green-500" />;
      case "whatsapp":
        return <MessageCircle className="h-4 w-4 text-green-600" />;
      default:
        return <MessageSquare className="h-4 w-4" />;
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case "sent":
        return "secondary";
      case "delivered":
        return "default";
      case "read":
        return "success";
      default:
        return "outline";
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case "sent":
        return <Clock className="h-4 w-4 text-muted-foreground" />;
      case "delivered":
        return <CheckCircle className="h-4 w-4 text-blue-500" />;
      case "read":
        return <CheckCircle className="h-4 w-4 text-green-500" />;
      default:
        return null;
    }
  };

  const handleSendMessage = () => {
    if (newMessage.trim()) {
      // TODO: Implement message sending
      console.log("Sending message:", newMessage);
      setNewMessage("");
    }
  };

  return (
    <div className="space-y-6">
      {/* Student Selector */}
      <Card>
        <CardHeader>
          <CardTitle>Select Student</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 md:grid-cols-2">
            {mockStudents.map((student) => (
              <Card
                key={student.id}
                className={`cursor-pointer transition-colors ${
                  selectedStudent === student.id ? "ring-2 ring-primary" : "hover:bg-muted"
                }`}
                onClick={() => setSelectedStudent(student.id)}
              >
                <CardContent className="p-4">
                  <div className="flex items-center gap-3">
                    <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center">
                      <MessageSquare className="h-5 w-5 text-primary" />
                    </div>
                    <div>
                      <p className="font-medium">{student.name}</p>
                      <p className="text-sm text-muted-foreground">
                        {student.class} • {student.admissionNumber}
                      </p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </CardContent>
      </Card>

      {selectedStudent && (
        <>
          {/* Quick Stats */}
          <div className="grid gap-4 md:grid-cols-3">
            <Card>
              <CardHeader className="pb-2">
                <div className="flex items-center gap-2">
                  <MessageSquare className="h-4 w-4 text-primary" />
                  <p className="text-sm text-muted-foreground">Total Messages</p>
                </div>
              </CardHeader>
              <CardContent>
                <p className="text-2xl font-bold">{mockMessages.length}</p>
                <p className="text-xs text-muted-foreground">This month</p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <div className="flex items-center gap-2">
                  <CheckCircle className="h-4 w-4 text-success" />
                  <p className="text-sm text-muted-foreground">Read Rate</p>
                </div>
              </CardHeader>
              <CardContent>
                <p className="text-2xl font-bold">85%</p>
                <p className="text-xs text-muted-foreground">Message read rate</p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <div className="flex items-center gap-2">
                  <Clock className="h-4 w-4 text-warning" />
                  <p className="text-sm text-muted-foreground">Response Time</p>
                </div>
              </CardHeader>
              <CardContent>
                <p className="text-2xl font-bold">2.5h</p>
                <p className="text-xs text-muted-foreground">Average response</p>
              </CardContent>
            </Card>
          </div>

          {/* Send New Message */}
          <Card>
            <CardHeader>
              <CardTitle>Send Message to School</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <label className="text-sm font-medium">Message</label>
                <Textarea
                  placeholder="Type your message here..."
                  value={newMessage}
                  onChange={(e) => setNewMessage(e.target.value)}
                  rows={4}
                />
              </div>
              <div className="flex gap-2">
                <Button onClick={handleSendMessage} disabled={!newMessage.trim()}>
                  <Send className="h-4 w-4 mr-2" />
                  Send Message
                </Button>
                <Button variant="outline">
                  <Phone className="h-4 w-4 mr-2" />
                  Call School
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* Message History */}
          <Card>
            <CardHeader>
              <CardTitle>Message History</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {mockMessages.map((message) => (
                  <div key={message.id} className="flex items-start gap-3 p-4 border rounded-lg">
                    <div className="flex-shrink-0">
                      {getMessageIcon(message.type)}
                    </div>
                    <div className="flex-1">
                      <div className="flex items-center justify-between mb-2">
                        <p className="font-medium">{message.sender}</p>
                        <div className="flex items-center gap-2">
                          {getStatusIcon(message.status)}
                          <Badge variant={getStatusColor(message.status)}>
                            {message.status}
                          </Badge>
                        </div>
                      </div>
                      <p className="text-sm text-muted-foreground mb-2">{message.content}</p>
                      <p className="text-xs text-muted-foreground">{message.timestamp}</p>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
