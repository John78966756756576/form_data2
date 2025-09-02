// Workflow management functions

import FormData from 'form-data';

export async function startWorkflow(fileInfo, additionalData = {}) {
    const N8N_WEBHOOK_URL = '/api/webhook';
    
    // Check if this is a workflow start or file submission
    const isFileSubmission = additionalData.action === 'file_submission';
    
    let requestBody;
    let headers = {
        'X-Workflow-Source': 'ai-claims-portal'
    };
    
    if (isFileSubmission) {
        // For file submissions, use proper FormData with the actual file
        const formData = new FormData();
        formData.append('file', fileInfo.file);
        
        // Add individual fields that N8N wait node expects
        formData.append('action', 'file_uploaded');
        formData.append('workflowId', additionalData.workflowId);
        formData.append('resumeToken', additionalData.resumeToken);
        formData.append('fileName', fileInfo.fileName);
        formData.append('fileSize', fileInfo.fileSize.toString());
        formData.append('fileType', fileInfo.fileType);
        formData.append('timestamp', new Date().toISOString());
        formData.append('step', 'file_processing');
        
        requestBody = formData;
        
        // Remove Content-Type header to let browser set it with boundary for FormData
        delete headers['Content-Type'];
        headers['X-Request-ID'] = additionalData.workflowId;
        headers['X-Resume-Token'] = additionalData.resumeToken;
    } else {
        // For workflow start, send JSON data
        const payload = {
            action: 'start_workflow',
            workflowId: `claims_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
            timestamp: new Date().toISOString(),
            source: 'web_portal',
            step: 'workflow_initiated'
        };
        
        requestBody = JSON.stringify(payload);
        headers['Content-Type'] = 'application/json';
        headers['X-Request-ID'] = payload.workflowId;
    }
    
    try {
        const response = await fetch(N8N_WEBHOOK_URL, {
            method: 'POST',
            headers: headers,
            body: requestBody
        });

        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }

        let result;
        try {
            result = await response.json();
        } catch (jsonError) {
            console.warn('⚠️ Webhook response was not valid JSON, assuming success:', jsonError);
            result = { success: true, message: 'Webhook triggered, no JSON response received.' };
        }
        
        // Log successful webhook trigger
        console.log('✅ N8N Webhook triggered successfully:', {
            action: isFileSubmission ? 'file_submission' : 'workflow_start',
            timestamp: new Date().toISOString(),
            webhookUrl: N8N_WEBHOOK_URL,
            response: result
        });
        
        return result;
        
    } catch (error) {
        console.error('❌ Error triggering n8n webhook:', error);
        throw error;
    }
}

// Helper function to generate unique session ID
function generateSessionId() {
    return `session_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
}