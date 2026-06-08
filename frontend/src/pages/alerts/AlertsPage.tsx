import { useEffect, useState } from 'react';
import { Button, Card, Col, DatePicker, Drawer, Form, Input, Row, Select, Table, Tag, Typography, message } from 'antd';
import type { Dayjs } from 'dayjs';
import dayjs from 'dayjs';
import type { ComplianceItem, ExpiringAlertsResponse, Project, Vendor } from '../../shared';
import { COMPLIANCE_ITEM_STATUSES, COMPLIANCE_ITEM_TYPES } from '../../shared';
import { createComplianceItem, fetchComplianceItems, fetchExpiringAlerts, updateComplianceItem, type ComplianceItemPayload } from '../../services/alerts';
import { fetchProjects } from '../../services/projects';
import { fetchVendors } from '../../services/vendors';

const TYPE_LABELS: Record<string, string> = {
  qualification: '资质证书',
  contract: '合同',
  insurance: '保险',
  safety: '安全许可',
  other: '其他',
};

const STATUS_LABELS: Record<string, string> = {
  active: '有效',
  expired: '已过期',
};

function formatDate(value: string | null | undefined) {
  if (!value) return '-';
  return value.split('T')[0];
}

function toFormValues(item: ComplianceItem): Record<string, unknown> {
  return {
    ...item,
    projectId: item.projectId ?? undefined,
    issueDate: item.issueDate ? dayjs(item.issueDate) : undefined,
    expiryDate: item.expiryDate ? dayjs(item.expiryDate) : undefined,
  };
}

function toPayload(values: Record<string, unknown>): ComplianceItemPayload {
  return {
    vendorId: values.vendorId as string,
    projectId: values.projectId as string | undefined,
    type: values.type as string,
    name: values.name as string,
    issueDate: (values.issueDate as Dayjs).format('YYYY-MM-DD'),
    expiryDate: (values.expiryDate as Dayjs).format('YYYY-MM-DD'),
    status: values.status as string,
    remark: values.remark as string | undefined,
  };
}

export function AlertsPage() {
  const [items, setItems] = useState<ComplianceItem[]>([]);
  const [alerts, setAlerts] = useState<ExpiringAlertsResponse>({ within7Days: [], within30Days: [] });
  const [vendors, setVendors] = useState<Vendor[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<ComplianceItem | null>(null);
  const [form] = Form.useForm();

  const issueDate = Form.useWatch('issueDate', form);

  const load = async () => {
    try {
      const [list, expiring, vendorList, projectList] = await Promise.all([
        fetchComplianceItems(),
        fetchExpiringAlerts(),
        fetchVendors(),
        fetchProjects(),
      ]);
      setItems(list);
      setAlerts(expiring);
      setVendors(vendorList);
      setProjects(projectList);
    } catch (error) {
      message.error(error instanceof Error ? error.message : '加载到期预警失败');
    }
  };

  useEffect(() => {
    void load();
  }, []);

  return (
    <Row gutter={[16, 16]}>
      <Col span={24}>
        <Card
          title="资质/合同到期管理"
          extra={
            <Button
              type="primary"
              onClick={() => {
                setEditing(null);
                form.resetFields();
                form.setFieldsValue({ status: 'active', type: 'qualification' });
                setOpen(true);
              }}
            >
              新增到期项
            </Button>
          }
        >
          <Table
            rowKey="id"
            dataSource={items}
            columns={[
              { title: '名称', dataIndex: 'name' },
              { title: '类型', dataIndex: 'type', render: (value: string) => TYPE_LABELS[value] ?? value },
              { title: '服务商', dataIndex: ['vendor', 'name'] },
              { title: '项目', dataIndex: ['project', 'name'], render: (value: string | undefined) => value || '-' },
              { title: '签发日期', dataIndex: 'issueDate', render: formatDate },
              { title: '到期日期', dataIndex: 'expiryDate', render: formatDate },
              { title: '状态', dataIndex: 'status', render: (value: string) => <Tag color={value === 'active' ? 'green' : 'red'}>{STATUS_LABELS[value] ?? value}</Tag> },
              {
                title: '操作',
                render: (_, record) => (
                  <Button
                    onClick={() => {
                      setEditing(record);
                      form.setFieldsValue(toFormValues(record));
                      setOpen(true);
                    }}
                  >
                    编辑
                  </Button>
                ),
              },
            ]}
          />
        </Card>
      </Col>
      <Col span={12}>
        <Card title="7 天内到期">
          <Table
            rowKey="id"
            pagination={false}
            dataSource={alerts.within7Days}
            columns={[
              { title: '名称', dataIndex: 'name' },
              { title: '服务商', dataIndex: ['vendor', 'name'] },
              { title: '到期日期', dataIndex: 'expiryDate', render: formatDate },
            ]}
          />
        </Card>
      </Col>
      <Col span={12}>
        <Card title="30 天内到期">
          <Table
            rowKey="id"
            pagination={false}
            dataSource={alerts.within30Days}
            columns={[
              { title: '名称', dataIndex: 'name' },
              { title: '服务商', dataIndex: ['vendor', 'name'] },
              { title: '到期日期', dataIndex: 'expiryDate', render: formatDate },
            ]}
          />
        </Card>
      </Col>
      <Drawer title={editing ? '编辑到期项' : '新增到期项'} open={open} onClose={() => setOpen(false)} width={520}>
        <Typography.Paragraph type="secondary">新增或修改后将同步更新首页统计和到期预警列表。</Typography.Paragraph>
        <Form
          layout="vertical"
          form={form}
          onFinish={async (values) => {
            try {
              const payload = toPayload(values);
              if (editing) {
                await updateComplianceItem(editing.id, payload);
                message.success('到期项已更新，首页统计和到期预警将同步更新');
              } else {
                await createComplianceItem(payload);
                message.success('到期项已创建，首页统计和到期预警将同步更新');
              }
              setOpen(false);
              form.resetFields();
              await load();
            } catch (error) {
              message.error(error instanceof Error ? error.message : '保存到期项失败');
            }
          }}
        >
          <Form.Item label="服务商" name="vendorId" rules={[{ required: true }]}>
            <Select options={vendors.map((item) => ({ label: item.name, value: item.id }))} />
          </Form.Item>
          <Form.Item label="项目" name="projectId">
            <Select allowClear options={projects.map((item) => ({ label: item.name, value: item.id }))} />
          </Form.Item>
          <Form.Item label="类型" name="type" rules={[{ required: true }]}>
            <Select options={COMPLIANCE_ITEM_TYPES.map((value) => ({ label: TYPE_LABELS[value] ?? value, value }))} />
          </Form.Item>
          <Form.Item label="名称" name="name" rules={[{ required: true }]}><Input /></Form.Item>
          <Form.Item label="签发日期" name="issueDate" rules={[{ required: true }]}>
            <DatePicker style={{ width: '100%' }} format="YYYY-MM-DD" placeholder="请选择签发日期" />
          </Form.Item>
          <Form.Item
            label="到期日期"
            name="expiryDate"
            dependencies={['issueDate']}
            rules={[
              { required: true },
              ({ getFieldValue }) => ({
                validator(_, value: Dayjs | undefined) {
                  if (!value || !getFieldValue('issueDate') || value.isAfter(getFieldValue('issueDate'))) {
                    return Promise.resolve();
                  }
                  return Promise.reject(new Error('到期日期必须晚于签发日期'));
                },
              }),
            ]}
          >
            <DatePicker
              style={{ width: '100%' }}
              format="YYYY-MM-DD"
              placeholder="请选择到期日期"
              disabledDate={(current) => (issueDate ? current.isBefore(issueDate, 'day') : false)}
            />
          </Form.Item>
          <Form.Item label="状态" name="status" rules={[{ required: true }]}>
            <Select options={COMPLIANCE_ITEM_STATUSES.map((value) => ({ label: STATUS_LABELS[value] ?? value, value }))} />
          </Form.Item>
          <Form.Item label="备注" name="remark"><Input.TextArea rows={4} /></Form.Item>
          <Button type="primary" htmlType="submit" block>保存</Button>
        </Form>
      </Drawer>
    </Row>
  );
}
