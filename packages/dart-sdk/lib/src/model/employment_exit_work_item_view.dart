//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'employment_exit_work_item_view.g.dart';

/// EmploymentExitWorkItemView
///
/// Properties:
/// * [id]
/// * [tenantId]
/// * [organizationId]
/// * [staffId]
/// * [exitTransitionId]
/// * [itemKind]
/// * [intentId]
/// * [evidenceRef]
/// * [status]
/// * [openedBy]
/// * [completedBy]
/// * [completedAt]
/// * [createdAt]
@BuiltValue()
abstract class EmploymentExitWorkItemView
    implements
        Built<EmploymentExitWorkItemView, EmploymentExitWorkItemViewBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'tenant_id')
  String get tenantId;

  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'staff_id')
  String get staffId;

  @BuiltValueField(wireName: r'exit_transition_id')
  String get exitTransitionId;

  @BuiltValueField(wireName: r'item_kind')
  String get itemKind;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'evidence_ref')
  String? get evidenceRef;

  @BuiltValueField(wireName: r'status')
  String get status;

  @BuiltValueField(wireName: r'opened_by')
  String get openedBy;

  @BuiltValueField(wireName: r'completed_by')
  String? get completedBy;

  @BuiltValueField(wireName: r'completed_at')
  DateTime? get completedAt;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  EmploymentExitWorkItemView._();

  factory EmploymentExitWorkItemView([
    void updates(EmploymentExitWorkItemViewBuilder b),
  ]) = _$EmploymentExitWorkItemView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(EmploymentExitWorkItemViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<EmploymentExitWorkItemView> get serializer =>
      _$EmploymentExitWorkItemViewSerializer();
}

class _$EmploymentExitWorkItemViewSerializer
    implements PrimitiveSerializer<EmploymentExitWorkItemView> {
  @override
  final Iterable<Type> types = const [
    EmploymentExitWorkItemView,
    _$EmploymentExitWorkItemView,
  ];

  @override
  final String wireName = r'EmploymentExitWorkItemView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    EmploymentExitWorkItemView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'tenant_id';
    yield serializers.serialize(
      object.tenantId,
      specifiedType: const FullType(String),
    );
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'staff_id';
    yield serializers.serialize(
      object.staffId,
      specifiedType: const FullType(String),
    );
    yield r'exit_transition_id';
    yield serializers.serialize(
      object.exitTransitionId,
      specifiedType: const FullType(String),
    );
    yield r'item_kind';
    yield serializers.serialize(
      object.itemKind,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'evidence_ref';
    yield object.evidenceRef == null
        ? null
        : serializers.serialize(
            object.evidenceRef,
            specifiedType: const FullType.nullable(String),
          );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(String),
    );
    yield r'opened_by';
    yield serializers.serialize(
      object.openedBy,
      specifiedType: const FullType(String),
    );
    yield r'completed_by';
    yield object.completedBy == null
        ? null
        : serializers.serialize(
            object.completedBy,
            specifiedType: const FullType.nullable(String),
          );
    yield r'completed_at';
    yield object.completedAt == null
        ? null
        : serializers.serialize(
            object.completedAt,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    EmploymentExitWorkItemView object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(
      serializers,
      object,
      specifiedType: specifiedType,
    ).toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required EmploymentExitWorkItemViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.id = valueDes;
          break;
        case r'tenant_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.tenantId = valueDes;
          break;
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
          break;
        case r'staff_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.staffId = valueDes;
          break;
        case r'exit_transition_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.exitTransitionId = valueDes;
          break;
        case r'item_kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.itemKind = valueDes;
          break;
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'evidence_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.evidenceRef = valueDes;
          break;
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.status = valueDes;
          break;
        case r'opened_by':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.openedBy = valueDes;
          break;
        case r'completed_by':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.completedBy = valueDes;
          break;
        case r'completed_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.completedAt = valueDes;
          break;
        case r'created_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.createdAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  EmploymentExitWorkItemView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = EmploymentExitWorkItemViewBuilder();
    final serializedList = (serialized as Iterable<Object?>).toList();
    final unhandled = <Object?>[];
    _deserializeProperties(
      serializers,
      serialized,
      specifiedType: specifiedType,
      serializedList: serializedList,
      unhandled: unhandled,
      result: result,
    );
    return result.build();
  }
}
