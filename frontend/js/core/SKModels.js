(function (w) {
  'use strict';
  class UserModel {
    constructor(data) { this.id = data.id || ''; this.name = data.name || ''; this.username = data.username || ''; this.role = data.role || 'Youth'; }
    canApproveProject() { return false; }
    canApproveBudget() { return false; }
    canUpdateProgress() { return false; }
  }
  class Chairperson extends UserModel { canApproveProject() { return true; } canApproveBudget() { return true; } canUpdateProgress() { return true; } }
  class Administrator extends UserModel { canApproveProject() { return true; } canApproveBudget() { return false; } canUpdateProgress() { return true; } }
  class Officer extends UserModel { canUpdateProgress() { return false; } }
  class CommitteeHead extends UserModel { canUpdateProgress() { return true; } }
  class Youth extends UserModel { }
  class Resident extends UserModel { }
  const userFactory = data => ({ Chairperson, Administrator, Treasurer: Officer, 'Committee Head': CommitteeHead, Officer, Youth, Resident }[data.role] || UserModel);

  class ProjectModel {
    #data;
    constructor(data) { this.#data = Object.assign({}, data || {}); this.#normalize(); }
    #normalize() {
      const d = this.#data;
      d.projectApprovalStatus = d.projectApprovalStatus || (['Approved', 'Rejected'].includes(d.approvalStatus) ? d.approvalStatus : 'Pending');
      d.budgetApprovalStatus = d.budgetApprovalStatus || 'Pending';
      if (d.projectApprovalStatus === 'Rejected') { d.status = 'Planning'; d.approvalStatus = 'Rejected'; }
      else if (d.budgetApprovalStatus === 'Rejected') { d.status = 'Budget Approval'; d.approvalStatus = 'Approved'; }
      else if (d.projectApprovalStatus === 'Pending') { d.status = 'Planning'; d.approvalStatus = 'Pending'; }
      else if (d.projectApprovalStatus === 'Approved' && d.budgetApprovalStatus !== 'Approved') { d.status = 'Budget Approval'; d.approvalStatus = 'Approved'; }
      else if (d.projectApprovalStatus === 'Approved' && d.budgetApprovalStatus === 'Approved' && ['Planning', 'Budget Approval'].includes(d.status)) { d.status = 'Implementation'; d.approvalStatus = 'Approved'; }
      const map = { Planning: 0, 'Budget Approval': 25, Implementation: 50, Monitoring: 75, Completed: 100 };
      if (!(d.status in map)) d.status = 'Planning'; d.completion = map[d.status];
    }
    get id() { return this.#data.id; } get stage() { return this.#data.status; } get projectApprovalStatus() { return this.#data.projectApprovalStatus; } get budgetApprovalStatus() { return this.#data.budgetApprovalStatus; }
    toRecord() { return Object.assign({}, this.#data); }
    approveProject(actor, approved, reason) {
      if (!actor || !actor.canApproveProject()) throw new Error('Project approval permission denied.');
      if (this.#data.projectApprovalStatus !== 'Pending') throw new Error('Project is not awaiting project approval.');
      const now = Date.now(), d = this.#data; d.projectApprovalStatus = approved ? 'Approved' : 'Rejected'; d.approvalStatus = d.projectApprovalStatus; d.projectReviewedAt = now; d.projectReviewedBy = actor.name || actor.role; d.rejectionReason = approved ? '' : String(reason || ''); d.approvalHistory = Array.isArray(d.approvalHistory) ? d.approvalHistory : []; d.approvalHistory.push({ stage: 'Project Approval', status: approved ? 'Approved' : 'Rejected', by: d.projectReviewedBy, at: new Date(now).toLocaleString(), reason: d.rejectionReason });
      if (approved) { d.status = 'Budget Approval'; d.completion = 25; d.budgetApprovalStatus = 'Pending'; } else { d.status = 'Planning'; d.completion = 0; d.budgetApprovalStatus = 'Pending'; }
      return this.toRecord();
    }
    approveBudget(actor, approved, reason) {
      if (!actor || !actor.canApproveBudget()) throw new Error('Budget approval permission denied.');
      if (this.#data.projectApprovalStatus !== 'Approved' || this.#data.budgetApprovalStatus !== 'Pending') throw new Error('This project is not awaiting budget approval.');
      const d = this.#data; d.budgetApprovalStatus = approved ? 'Approved' : 'Rejected'; d.budgetReviewedAt = Date.now(); d.budgetReviewedBy = actor.name || actor.role; d.budgetRejectionReason = approved ? '' : String(reason || '');
      d.status = approved ? 'Implementation' : 'Budget Approval'; d.completion = approved ? 50 : 25; d.approvalHistory = Array.isArray(d.approvalHistory) ? d.approvalHistory : []; d.approvalHistory.push({ stage: 'Budget Approval', status: approved ? 'Approved' : 'Rejected', by: d.budgetReviewedBy, at: new Date(d.budgetReviewedAt).toLocaleString(), reason: d.budgetRejectionReason }); return this.toRecord();
    }
    advance(actor, nextStage) {
      if (!actor || !actor.canUpdateProgress()) throw new Error('Progress update permission denied.');
      if (this.#data.projectApprovalStatus !== 'Approved' || this.#data.budgetApprovalStatus !== 'Approved') throw new Error('Both approval stages must be complete.');
      const transitions = { Implementation: 'Monitoring', Monitoring: 'Completed' };
      if (transitions[this.#data.status] !== nextStage) throw new Error('Invalid project stage transition.');
      this.#data.status = nextStage; this.#data.completion = nextStage === 'Monitoring' ? 75 : 100; this.#data.progressAt = Date.now(); this.#data.progressBy = actor.name || actor.role; return this.toRecord();
    }
  }
  class SuggestionModel { constructor(record) { this.record = Object.assign({}, record || {}); } toRecord() { return Object.assign({}, this.record); } }
  class ExpenseModel { constructor(record) { this.record = Object.assign({}, record || {}); this.record.amount = Math.max(0, Number(this.record.amount) || 0); } get amount() { return this.record.amount; } toRecord() { return Object.assign({}, this.record); } }
  class StorageManager {
    static read(key, fallback) { try { const v = JSON.parse(localStorage.getItem(key)); return v == null ? fallback : v; } catch (_) { return fallback; } }
    static write(key, value) { localStorage.setItem(key, JSON.stringify(value)); }
  }
  class ProjectManager {
    approve(id, actor, approved, reason) { return w.SK.ProjectWorkflow.approveProject(id, approved, reason, actor); }
    approveBudget(id, actor, approved, reason) { return w.SK.ProjectWorkflow.approveBudget(id, approved, reason, actor); }
    advance(id, actor, stage) { return w.SK.ProjectWorkflow.advanceStage(id, stage, actor); }
  }
  w.SKModels = { UserModel, Chairperson, Administrator, Officer, CommitteeHead, Youth, Resident, userFactory, ProjectModel, SuggestionModel, ExpenseModel, StorageManager, ProjectManager };
})(window);
