//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_assignment_journey_delivery_retry_result_dto.g.dart';

/// LmsAssignmentJourneyDeliveryRetryResultDto
///
/// Properties:
/// * [deliveryId]
/// * [state]
@BuiltValue()
abstract class LmsAssignmentJourneyDeliveryRetryResultDto
    implements
        Built<
          LmsAssignmentJourneyDeliveryRetryResultDto,
          LmsAssignmentJourneyDeliveryRetryResultDtoBuilder
        > {
  @BuiltValueField(wireName: r'deliveryId')
  String get deliveryId;

  @BuiltValueField(wireName: r'state')
  LmsAssignmentJourneyDeliveryRetryResultDtoStateEnum get state;
  // enum stateEnum {  PENDING,  PROVIDER_ACCEPTED,  DELIVERED,  FAILED,  INDETERMINATE,  };

  LmsAssignmentJourneyDeliveryRetryResultDto._();

  factory LmsAssignmentJourneyDeliveryRetryResultDto([
    void updates(LmsAssignmentJourneyDeliveryRetryResultDtoBuilder b),
  ]) = _$LmsAssignmentJourneyDeliveryRetryResultDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsAssignmentJourneyDeliveryRetryResultDtoBuilder b) =>
      b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsAssignmentJourneyDeliveryRetryResultDto>
  get serializer => _$LmsAssignmentJourneyDeliveryRetryResultDtoSerializer();
}

class _$LmsAssignmentJourneyDeliveryRetryResultDtoSerializer
    implements PrimitiveSerializer<LmsAssignmentJourneyDeliveryRetryResultDto> {
  @override
  final Iterable<Type> types = const [
    LmsAssignmentJourneyDeliveryRetryResultDto,
    _$LmsAssignmentJourneyDeliveryRetryResultDto,
  ];

  @override
  final String wireName = r'LmsAssignmentJourneyDeliveryRetryResultDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsAssignmentJourneyDeliveryRetryResultDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'deliveryId';
    yield serializers.serialize(
      object.deliveryId,
      specifiedType: const FullType(String),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(
        LmsAssignmentJourneyDeliveryRetryResultDtoStateEnum,
      ),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsAssignmentJourneyDeliveryRetryResultDto object, {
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
    required LmsAssignmentJourneyDeliveryRetryResultDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'deliveryId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.deliveryId = valueDes;
          break;
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      LmsAssignmentJourneyDeliveryRetryResultDtoStateEnum,
                    ),
                  )
                  as LmsAssignmentJourneyDeliveryRetryResultDtoStateEnum;
          result.state = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LmsAssignmentJourneyDeliveryRetryResultDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsAssignmentJourneyDeliveryRetryResultDtoBuilder();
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

class LmsAssignmentJourneyDeliveryRetryResultDtoStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'PENDING')
  static const LmsAssignmentJourneyDeliveryRetryResultDtoStateEnum PENDING =
      _$lmsAssignmentJourneyDeliveryRetryResultDtoStateEnum_PENDING;
  @BuiltValueEnumConst(wireName: r'PROVIDER_ACCEPTED')
  static const LmsAssignmentJourneyDeliveryRetryResultDtoStateEnum
  PROVIDER_ACCEPTED =
      _$lmsAssignmentJourneyDeliveryRetryResultDtoStateEnum_PROVIDER_ACCEPTED;
  @BuiltValueEnumConst(wireName: r'DELIVERED')
  static const LmsAssignmentJourneyDeliveryRetryResultDtoStateEnum DELIVERED =
      _$lmsAssignmentJourneyDeliveryRetryResultDtoStateEnum_DELIVERED;
  @BuiltValueEnumConst(wireName: r'FAILED')
  static const LmsAssignmentJourneyDeliveryRetryResultDtoStateEnum FAILED =
      _$lmsAssignmentJourneyDeliveryRetryResultDtoStateEnum_FAILED;
  @BuiltValueEnumConst(wireName: r'INDETERMINATE')
  static const LmsAssignmentJourneyDeliveryRetryResultDtoStateEnum
  INDETERMINATE =
      _$lmsAssignmentJourneyDeliveryRetryResultDtoStateEnum_INDETERMINATE;

  static Serializer<LmsAssignmentJourneyDeliveryRetryResultDtoStateEnum>
  get serializer =>
      _$lmsAssignmentJourneyDeliveryRetryResultDtoStateEnumSerializer;

  const LmsAssignmentJourneyDeliveryRetryResultDtoStateEnum._(String name)
    : super(name);

  static BuiltSet<LmsAssignmentJourneyDeliveryRetryResultDtoStateEnum>
  get values => _$lmsAssignmentJourneyDeliveryRetryResultDtoStateEnumValues;
  static LmsAssignmentJourneyDeliveryRetryResultDtoStateEnum valueOf(
    String name,
  ) => _$lmsAssignmentJourneyDeliveryRetryResultDtoStateEnumValueOf(name);
}
