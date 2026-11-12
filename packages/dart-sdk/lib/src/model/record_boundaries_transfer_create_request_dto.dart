//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'record_boundaries_transfer_create_request_dto.g.dart';

/// RecordBoundariesTransferCreateRequestDto
///
/// Properties:
/// * [organizationId] - Source leaf school (organization) the learner belongs to
/// * [destinationOrganizationId] - Destination sibling leaf school (organization)
/// * [learnerId] - Learner (student) id at the source school
/// * [effectiveDate] - Requested effective date (school-local calendar date)
/// * [intentId] - Client intent id. A retry with the same intent returns the same transfer with no second request.
@BuiltValue()
abstract class RecordBoundariesTransferCreateRequestDto
    implements
        Built<
          RecordBoundariesTransferCreateRequestDto,
          RecordBoundariesTransferCreateRequestDtoBuilder
        > {
  /// Source leaf school (organization) the learner belongs to
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  /// Destination sibling leaf school (organization)
  @BuiltValueField(wireName: r'destination_organization_id')
  String get destinationOrganizationId;

  /// Learner (student) id at the source school
  @BuiltValueField(wireName: r'learner_id')
  String get learnerId;

  /// Requested effective date (school-local calendar date)
  @BuiltValueField(wireName: r'effective_date')
  String get effectiveDate;

  /// Client intent id. A retry with the same intent returns the same transfer with no second request.
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  RecordBoundariesTransferCreateRequestDto._();

  factory RecordBoundariesTransferCreateRequestDto([
    void updates(RecordBoundariesTransferCreateRequestDtoBuilder b),
  ]) = _$RecordBoundariesTransferCreateRequestDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RecordBoundariesTransferCreateRequestDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecordBoundariesTransferCreateRequestDto> get serializer =>
      _$RecordBoundariesTransferCreateRequestDtoSerializer();
}

class _$RecordBoundariesTransferCreateRequestDtoSerializer
    implements PrimitiveSerializer<RecordBoundariesTransferCreateRequestDto> {
  @override
  final Iterable<Type> types = const [
    RecordBoundariesTransferCreateRequestDto,
    _$RecordBoundariesTransferCreateRequestDto,
  ];

  @override
  final String wireName = r'RecordBoundariesTransferCreateRequestDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecordBoundariesTransferCreateRequestDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'destination_organization_id';
    yield serializers.serialize(
      object.destinationOrganizationId,
      specifiedType: const FullType(String),
    );
    yield r'learner_id';
    yield serializers.serialize(
      object.learnerId,
      specifiedType: const FullType(String),
    );
    yield r'effective_date';
    yield serializers.serialize(
      object.effectiveDate,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    RecordBoundariesTransferCreateRequestDto object, {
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
    required RecordBoundariesTransferCreateRequestDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'organization_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.organizationId = valueDes;
          break;
        case r'destination_organization_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.destinationOrganizationId = valueDes;
          break;
        case r'learner_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.learnerId = valueDes;
          break;
        case r'effective_date':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.effectiveDate = valueDes;
          break;
        case r'intent_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.intentId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RecordBoundariesTransferCreateRequestDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecordBoundariesTransferCreateRequestDtoBuilder();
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
