import { useEffect, useState } from 'react';
import { Button, Card, Col, DatePicker, Descriptions, Drawer, Form, Input, Row, Select, Space, Table, Tag, Typography, message } from 'antd';
import type { Dayjs } from 'dayjs';
import dayjs from 'dayjs';
import type { ComplianceItem, Project, Vendor } from '../../shared';
import { COMPLIANCE_ITEM_STATUSES, COMPLIANCE_ITEM_TYPES } from '../../shared';
import {
  createComplianceItem,
  fetchComplianceItem,
  fetchComplianceItems,
  updateComplianceItem,
  type ComplianceItemPayload,
  type ComplianceItemQueryParams,
} from '../../services/complianceItems';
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

const STATUS_COLORS: Record<string, string> = {
  active: 'green',
  expired: 'red',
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

export function ComplianceItemsPage() {
  const [items, setItems] = useState<ComplianceItem[]>([]);
  const [vendors, setVendors] = useState<Vendor[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(false);

  const [formOpen, setFormOpen] = useState(false);
  const [viewOpen, setViewOpen] = useState(false);
  const [editing, setEditing] = useState<ComplianceItem | null>(null);
  const [viewing, setViewing] = useState<ComplianceItem | null>(null);
  const [form] = Form.useForm();
  const [queryForm] = Form.useForm();

  const load = async (params?: ComplianceItemQueryParams) => {
    setLoading(true);
    try {
      const [list, vendorList, projectList] = await Promise.all([
        fetchComplianceItems(params),
        fetchVendors(),
        fetchProjects(),
      ]);
      setItems(list);
      setVendors(vendorList);
      setProjects(projectList);
    } catch (error) {
      message.error(error instanceof Error ? error.message : '加载合规资料失败');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const handleSearch = () => {
    const values = queryForm.getFieldsValue();
    void load(values);
  };

  const handleReset = () => {
    queryForm.resetFields();
    void load();
  };

  const handleView = async (record: ComplianceItem) => {
    try {
      const detail = await fetchComplianceItem(record.id);
      setViewing(detail);
      setViewOpen(true);
    } catch (error) {
      message.error(error instanceof Error ? error.message : '加载详情失败');
    }
  };

  const issueDate = Form.useWatch('issueDate', form);

  return (
    <Row gutter={[16, 16]}>
      <Col span={24}>
        <Card>
          <Form layout="inline" form={queryForm} onFinish={handleSearch}>
            <Form.Item label="服务商" name="vendorId">
              <Select allowClear placeholder="请选择" style={{ width: 180 }} options={vendors.map((v) => ({ label: v.name, value: v.id }))} />
            </Form.Item>
            <Form.Item label="项目" name="projectId">
              <Select allowClear placeholder="请选择" style={{ width: 180 }} options={projects.map((p) => ({ label: p.name, value: p.id }))} />
            </Form.Item>
            <Form.Item label="资料类型" name="type">
              <Select allowClear placeholder="请选择" style={{ width: 150 }} options={COMPLIANCE_ITEM_TYPES.map((v) => ({ label: TYPE_LABELS[v] ?? v, value: v }))} />
            </Form.Item>
            <Form.Item label="状态" name="status">
              <Select allowClear placeholder="请选择" style={{ width: 120 }} options={COMPLIANCE_ITEM_STATUSES.map((v) => ({ label: STATUS_LABELS[v] ?? v, value: v }))} />
            </Form.Item>
            <Form.Item label="关键词" name="keyword">
              <Input placeholder="名称/备注" style={{ width: 180 }} />
            </Form.Item>
            <Form.Item>
              <Space>
                <Button type="primary" htmlType="submit">查询</Button>
                <Button onClick={handleReset}>重置</Button>
              </Space>
            </Form.Item>
          </Form>
        </Card>
      </Col>

      <Col span={24}>
        <Card
          title="合规资料维护"
          extra={
            <Button
              type="primary"
              onClick={() => {
                setEditing(null);
                form.resetFields();
                form.setFieldsValue({ status: 'active', type: 'qualification' });
                setFormOpen(true);
              }}
            >
              新增资料
            </Button>
          }
        >
          <Table
            rowKey="id"
            loading={loading}
            dataSource={items}
            columns={[
              { title: '资料名称', dataIndex: 'name' },
              { title: '资料类型', dataIndex: 'type', render: (value: string) => TYPE_LABELS[value] ?? value },
              { title: '服务商', dataIndex: ['vendor', 'name'] },
              { title: '关联项目', dataIndex: ['project', 'name'], render: (value: string | undefined) => value || '-' },
              { title: '签发日期', dataIndex: 'issueDate', render: formatDate },
              { title: '到期日期', dataIndex: 'expiryDate', render: formatDate },
              {
                title: '状态',
                dataIndex: 'status',
                render: (value: string) => <Tag color={STATUS_COLORS[value] ?? 'default'}>{STATUS_LABELS[value] ?? value}</Tag>,
              },
              { title: '备注', dataIndex: 'remark', render: (value: string | null) => value || '-' },
              {
                title: '操作',
                render: (_, record) => (
                  <Space>
                    <Button type="link" onClick={() => void handleView(record)}>查看</Button>
                    <Button
                      type="link"
                      onClick={() => {
                        setEditing(record);
                        form.setFieldsValue(toFormValues(record));
                        setFormOpen(true);
                      }}
                    >
                      编辑
                    </Button>
                  </Space>
                ),
              },
            ]}
          />
        </Card>
      </Col>

      <Drawer title={editing ? '编辑合规资料' : '新增合规资料'} open={formOpen} onClose={() => setFormOpen(false)} width={520}>
        <Typography.Paragraph type="secondary">维护服务商、关联项目、资料类型、名称、签发/到期日期、状态和备注。</Typography.Paragraph>
        <Form
          layout="vertical"
          form={form}
          onFinish={async (values) => {
            try {
              const payload = toPayload(values);
              if (editing) {
                await updateComplianceItem(editing.id, payload);
                message.success('合规资料已更新，首页统计和到期预警将同步更新');
              } else {
                await createComplianceItem(payload);
                message.success('合规资料已创建，首页统计和到期预警将同步更新');
              }
              setFormOpen(false);
              form.resetFields();
              const query = queryForm.getFieldsValue();
              await load(query);
            } catch (error) {
              message.error(error instanceof Error ? error.message : '保存失败');
            }
          }}
        >
          <Form.Item label="服务商" name="vendorId" rules={[{ required: true, message: '请选择服务商' }]}>
            <Select placeholder="请选择服务商" options={vendors.map((item) => ({ label: item.name, value: item.id }))} />
          </Form.Item>
          <Form.Item label="关联项目" name="projectId">
            <Select allowClear placeholder="请选择关联项目（可选）" options={projects.map((item) => ({ label: item.name, value: item.id }))} />
          </Form.Item>
          <Form.Item label="资料类型" name="type" rules={[{ required: true, message: '请选择资料类型' }]}>
            <Select placeholder="请选择资料类型" options={COMPLIANCE_ITEM_TYPES.map((value) => ({ label: TYPE_LABELS[value] ?? value, value }))} />
          </Form.Item>
          <Form.Item label="资料名称" name="name" rules={[{ required: true, message: '请输入资料名称' }]}>
            <Input placeholder="请输入资料名称" />
          </Form.Item>
          <Form.Item label="签发日期" name="issueDate" rules={[{ required: true, message: '请选择签发日期' }]}>
            <DatePicker style={{ width: '100%' }} format="YYYY-MM-DD" placeholder="请选择签发日期" />
          </Form.Item>
          <Form.Item
            label="到期日期"
            name="expiryDate"
            dependencies={['issueDate']}
            rules={[
              { required: true, message: '请选择到期日期' },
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
          <Form.Item label="状态" name="status" rules={[{ required: true, message: '请选择状态' }]}>
            <Select placeholder="请选择状态" options={COMPLIANCE_ITEM_STATUSES.map((value) => ({ label: STATUS_LABELS[value] ?? value, value }))} />
          </Form.Item>
          <Form.Item label="备注" name="remark">
            <Input.TextArea rows={4} placeholder="请输入备注（可选）" />
          </Form.Item>
          <Button type="primary" htmlType="submit" block>保存</Button>
        </Form>
      </Drawer>

      <Drawer title="合规资料详情" open={viewOpen} onClose={() => setViewOpen(false)} width={520}>
        {viewing && (
          <Descriptions column={1} bordered size="small">
            <Descriptions.Item label="资料名称">{viewing.name}</Descriptions.Item>
            <Descriptions.Item label="资料类型">{TYPE_LABELS[viewing.type] ?? viewing.type}</Descriptions.Item>
            <Descriptions.Item label="服务商">{viewing.vendor?.name ?? '-'}</Descriptions.Item>
            <Descriptions.Item label="关联项目">{viewing.project?.name ?? '-'}</Descriptions.Item>
            <Descriptions.Item label="签发日期">{formatDate(viewing.issueDate)}</Descriptions.Item>
            <Descriptions.Item label="到期日期">{formatDate(viewing.expiryDate)}</Descriptions.Item>
            <Descriptions.Item label="状态">
              <Tag color={STATUS_COLORS[viewing.status] ?? 'default'}>{STATUS_LABELS[viewing.status] ?? viewing.status}</Tag>
            </Descriptions.Item>
            <Descriptions.Item label="备注">{viewing.remark ?? '-'}</Descriptions.Item>
          </Descriptions>
        )}
      </Drawer>
    </Row>
  );
}
