//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'employment_evidence_item_view.g.dart';

/// EmploymentEvidenceItemView
///
/// Properties:
/// * [id]
/// * [tenantId]
/// * [organizationId]
/// * [investigationId]
/// * [intentId]
/// * [itemKind]
/// * [evidenceVersionRef]
/// * [provenanceRef]
/// * [disclosableToSubject]
/// * [recordedBy]
/// * [createdAt]
@BuiltValue()
abstract class EmploymentEvidenceItemView
    implements
        Built<EmploymentEvidenceItemView, EmploymentEvidenceItemViewBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'tenant_id')
  String get tenantId;

  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'investigation_id')
  String get investigationId;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'item_kind')
  String get itemKind;

  @BuiltValueField(wireName: r'evidence_version_ref')
  String get evidenceVersionRef;

  @BuiltValueField(wireName: r'provenance_ref')
  String get provenanceRef;

  @BuiltValueField(wireName: r'disclosable_to_subject')
  bool get disclosableToSubject;

  @BuiltValueField(wireName: r'recorded_by')
  String get recordedBy;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  EmploymentEvidenceItemView._();

  factory EmploymentEvidenceItemView([
    void updates(EmploymentEvidenceItemViewBuilder b),
  ]) = _$EmploymentEvidenceItemView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(EmploymentEvidenceItemViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<EmploymentEvidenceItemView> get serializer =>
      _$EmploymentEvidenceItemViewSerializer();
}

class _$EmploymentEvidenceItemViewSerializer
    implements PrimitiveSerializer<EmploymentEvidenceItemView> {
  @override
  final Iterable<Type> types = const [
    EmploymentEvidenceItemView,
    _$EmploymentEvidenceItemView,
  ];

  @override
  final String wireName = r'EmploymentEvidenceItemView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    EmploymentEvidenceItemView object, {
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
    yield r'investigation_id';
    yield serializers.serialize(
      object.investigationId,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'item_kind';
    yield serializers.serialize(
      object.itemKind,
      specifiedType: const FullType(String),
    );
    yield r'evidence_version_ref';
    yield serializers.serialize(
      object.evidenceVersionRef,
      specifiedType: const FullType(String),
    );
    yield r'provenance_ref';
    yield serializers.serialize(
      object.provenanceRef,
      specifiedType: const FullType(String),
    );
    yield r'disclosable_to_subject';
    yield serializers.serialize(
      object.disclosableToSubject,
      specifiedType: const FullType(bool),
    );
    yield r'recorded_by';
    yield serializers.serialize(
      object.recordedBy,
      specifiedType: const FullType(String),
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
    EmploymentEvidenceItemView object, {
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
    required EmploymentEvidenceItemViewBuilder result,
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
        case r'investigation_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.investigationId = valueDes;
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
        case r'item_kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.itemKind = valueDes;
          break;
        case r'evidence_version_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.evidenceVersionRef = valueDes;
          break;
        case r'provenance_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.provenanceRef = valueDes;
          break;
        case r'disclosable_to_subject':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.disclosableToSubject = valueDes;
          break;
        case r'recorded_by':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.recordedBy = valueDes;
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
  EmploymentEvidenceItemView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = EmploymentEvidenceItemViewBuilder();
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
