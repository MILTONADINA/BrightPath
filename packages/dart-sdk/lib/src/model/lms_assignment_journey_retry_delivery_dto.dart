//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_assignment_journey_retry_delivery_dto.g.dart';

/// LmsAssignmentJourneyRetryDeliveryDto
///
/// Properties:
/// * [intentId] - Stable client intent id; a retry reuses it
@BuiltValue()
abstract class LmsAssignmentJourneyRetryDeliveryDto
    implements
        Built<
          LmsAssignmentJourneyRetryDeliveryDto,
          LmsAssignmentJourneyRetryDeliveryDtoBuilder
        > {
  /// Stable client intent id; a retry reuses it
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  LmsAssignmentJourneyRetryDeliveryDto._();

  factory LmsAssignmentJourneyRetryDeliveryDto([
    void updates(LmsAssignmentJourneyRetryDeliveryDtoBuilder b),
  ]) = _$LmsAssignmentJourneyRetryDeliveryDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsAssignmentJourneyRetryDeliveryDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsAssignmentJourneyRetryDeliveryDto> get serializer =>
      _$LmsAssignmentJourneyRetryDeliveryDtoSerializer();
}

class _$LmsAssignmentJourneyRetryDeliveryDtoSerializer
    implements PrimitiveSerializer<LmsAssignmentJourneyRetryDeliveryDto> {
  @override
  final Iterable<Type> types = const [
    LmsAssignmentJourneyRetryDeliveryDto,
    _$LmsAssignmentJourneyRetryDeliveryDto,
  ];

  @override
  final String wireName = r'LmsAssignmentJourneyRetryDeliveryDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsAssignmentJourneyRetryDeliveryDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsAssignmentJourneyRetryDeliveryDto object, {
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
    required LmsAssignmentJourneyRetryDeliveryDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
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
  LmsAssignmentJourneyRetryDeliveryDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsAssignmentJourneyRetryDeliveryDtoBuilder();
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
