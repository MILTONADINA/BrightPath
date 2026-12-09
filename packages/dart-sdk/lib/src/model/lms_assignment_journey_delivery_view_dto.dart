//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_assignment_journey_delivery_view_dto.g.dart';

/// LmsAssignmentJourneyDeliveryViewDto
///
/// Properties:
/// * [deliveryId]
/// * [recipientRef]
/// * [channel]
/// * [state]
/// * [updatedAt]
/// * [retryAvailable]
@BuiltValue()
abstract class LmsAssignmentJourneyDeliveryViewDto
    implements
        Built<
          LmsAssignmentJourneyDeliveryViewDto,
          LmsAssignmentJourneyDeliveryViewDtoBuilder
        > {
  @BuiltValueField(wireName: r'deliveryId')
  String get deliveryId;

  @BuiltValueField(wireName: r'recipientRef')
  String get recipientRef;

  @BuiltValueField(wireName: r'channel')
  String get channel;

  @BuiltValueField(wireName: r'state')
  LmsAssignmentJourneyDeliveryViewDtoStateEnum get state;
  // enum stateEnum {  PENDING,  PROVIDER_ACCEPTED,  DELIVERED,  FAILED,  INDETERMINATE,  };

  @BuiltValueField(wireName: r'updatedAt')
  DateTime get updatedAt;

  @BuiltValueField(wireName: r'retryAvailable')
  bool get retryAvailable;

  LmsAssignmentJourneyDeliveryViewDto._();

  factory LmsAssignmentJourneyDeliveryViewDto([
    void updates(LmsAssignmentJourneyDeliveryViewDtoBuilder b),
  ]) = _$LmsAssignmentJourneyDeliveryViewDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsAssignmentJourneyDeliveryViewDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsAssignmentJourneyDeliveryViewDto> get serializer =>
      _$LmsAssignmentJourneyDeliveryViewDtoSerializer();
}

class _$LmsAssignmentJourneyDeliveryViewDtoSerializer
    implements PrimitiveSerializer<LmsAssignmentJourneyDeliveryViewDto> {
  @override
  final Iterable<Type> types = const [
    LmsAssignmentJourneyDeliveryViewDto,
    _$LmsAssignmentJourneyDeliveryViewDto,
  ];

  @override
  final String wireName = r'LmsAssignmentJourneyDeliveryViewDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsAssignmentJourneyDeliveryViewDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'deliveryId';
    yield serializers.serialize(
      object.deliveryId,
      specifiedType: const FullType(String),
    );
    yield r'recipientRef';
    yield serializers.serialize(
      object.recipientRef,
      specifiedType: const FullType(String),
    );
    yield r'channel';
    yield serializers.serialize(
      object.channel,
      specifiedType: const FullType(String),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(
        LmsAssignmentJourneyDeliveryViewDtoStateEnum,
      ),
    );
    yield r'updatedAt';
    yield serializers.serialize(
      object.updatedAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'retryAvailable';
    yield serializers.serialize(
      object.retryAvailable,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsAssignmentJourneyDeliveryViewDto object, {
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
    required LmsAssignmentJourneyDeliveryViewDtoBuilder result,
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
        case r'recipientRef':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.recipientRef = valueDes;
          break;
        case r'channel':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.channel = valueDes;
          break;
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      LmsAssignmentJourneyDeliveryViewDtoStateEnum,
                    ),
                  )
                  as LmsAssignmentJourneyDeliveryViewDtoStateEnum;
          result.state = valueDes;
          break;
        case r'updatedAt':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.updatedAt = valueDes;
          break;
        case r'retryAvailable':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.retryAvailable = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LmsAssignmentJourneyDeliveryViewDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsAssignmentJourneyDeliveryViewDtoBuilder();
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

class LmsAssignmentJourneyDeliveryViewDtoStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'PENDING')
  static const LmsAssignmentJourneyDeliveryViewDtoStateEnum PENDING =
      _$lmsAssignmentJourneyDeliveryViewDtoStateEnum_PENDING;
  @BuiltValueEnumConst(wireName: r'PROVIDER_ACCEPTED')
  static const LmsAssignmentJourneyDeliveryViewDtoStateEnum PROVIDER_ACCEPTED =
      _$lmsAssignmentJourneyDeliveryViewDtoStateEnum_PROVIDER_ACCEPTED;
  @BuiltValueEnumConst(wireName: r'DELIVERED')
  static const LmsAssignmentJourneyDeliveryViewDtoStateEnum DELIVERED =
      _$lmsAssignmentJourneyDeliveryViewDtoStateEnum_DELIVERED;
  @BuiltValueEnumConst(wireName: r'FAILED')
  static const LmsAssignmentJourneyDeliveryViewDtoStateEnum FAILED =
      _$lmsAssignmentJourneyDeliveryViewDtoStateEnum_FAILED;
  @BuiltValueEnumConst(wireName: r'INDETERMINATE')
  static const LmsAssignmentJourneyDeliveryViewDtoStateEnum INDETERMINATE =
      _$lmsAssignmentJourneyDeliveryViewDtoStateEnum_INDETERMINATE;

  static Serializer<LmsAssignmentJourneyDeliveryViewDtoStateEnum>
  get serializer => _$lmsAssignmentJourneyDeliveryViewDtoStateEnumSerializer;

  const LmsAssignmentJourneyDeliveryViewDtoStateEnum._(String name)
    : super(name);

  static BuiltSet<LmsAssignmentJourneyDeliveryViewDtoStateEnum> get values =>
      _$lmsAssignmentJourneyDeliveryViewDtoStateEnumValues;
  static LmsAssignmentJourneyDeliveryViewDtoStateEnum valueOf(String name) =>
      _$lmsAssignmentJourneyDeliveryViewDtoStateEnumValueOf(name);
}
