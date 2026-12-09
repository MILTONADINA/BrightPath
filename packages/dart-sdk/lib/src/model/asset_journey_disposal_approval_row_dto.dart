//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'asset_journey_disposal_approval_row_dto.g.dart';

/// AssetJourneyDisposalApprovalRowDto
///
/// Properties:
/// * [id]
/// * [tenantId]
/// * [organizationId]
/// * [disposalId]
/// * [approverId]
/// * [requestedBy]
/// * [decision]
/// * [intentId]
/// * [createdAt]
@BuiltValue()
abstract class AssetJourneyDisposalApprovalRowDto
    implements
        Built<
          AssetJourneyDisposalApprovalRowDto,
          AssetJourneyDisposalApprovalRowDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'tenant_id')
  String get tenantId;

  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'disposal_id')
  String get disposalId;

  @BuiltValueField(wireName: r'approver_id')
  String get approverId;

  @BuiltValueField(wireName: r'requested_by')
  String get requestedBy;

  @BuiltValueField(wireName: r'decision')
  String get decision;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  AssetJourneyDisposalApprovalRowDto._();

  factory AssetJourneyDisposalApprovalRowDto([
    void updates(AssetJourneyDisposalApprovalRowDtoBuilder b),
  ]) = _$AssetJourneyDisposalApprovalRowDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AssetJourneyDisposalApprovalRowDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AssetJourneyDisposalApprovalRowDto> get serializer =>
      _$AssetJourneyDisposalApprovalRowDtoSerializer();
}

class _$AssetJourneyDisposalApprovalRowDtoSerializer
    implements PrimitiveSerializer<AssetJourneyDisposalApprovalRowDto> {
  @override
  final Iterable<Type> types = const [
    AssetJourneyDisposalApprovalRowDto,
    _$AssetJourneyDisposalApprovalRowDto,
  ];

  @override
  final String wireName = r'AssetJourneyDisposalApprovalRowDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AssetJourneyDisposalApprovalRowDto object, {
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
    yield r'disposal_id';
    yield serializers.serialize(
      object.disposalId,
      specifiedType: const FullType(String),
    );
    yield r'approver_id';
    yield serializers.serialize(
      object.approverId,
      specifiedType: const FullType(String),
    );
    yield r'requested_by';
    yield serializers.serialize(
      object.requestedBy,
      specifiedType: const FullType(String),
    );
    yield r'decision';
    yield serializers.serialize(
      object.decision,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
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
    AssetJourneyDisposalApprovalRowDto object, {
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
    required AssetJourneyDisposalApprovalRowDtoBuilder result,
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
        case r'disposal_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.disposalId = valueDes;
          break;
        case r'approver_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.approverId = valueDes;
          break;
        case r'requested_by':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.requestedBy = valueDes;
          break;
        case r'decision':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.decision = valueDes;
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
  AssetJourneyDisposalApprovalRowDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AssetJourneyDisposalApprovalRowDtoBuilder();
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
