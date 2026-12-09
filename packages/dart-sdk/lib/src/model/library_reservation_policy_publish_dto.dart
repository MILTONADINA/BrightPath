//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'library_reservation_policy_publish_dto.g.dart';

/// LibraryReservationPolicyPublishDto
///
/// Properties:
/// * [organizationId] - School the policy governs
/// * [holdHours] - Hours a reservation is held before it expires
/// * [intentId] - Client intent ID (FR-003); a retry reuses this value
@BuiltValue()
abstract class LibraryReservationPolicyPublishDto
    implements
        Built<
          LibraryReservationPolicyPublishDto,
          LibraryReservationPolicyPublishDtoBuilder
        > {
  /// School the policy governs
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  /// Hours a reservation is held before it expires
  @BuiltValueField(wireName: r'hold_hours')
  num get holdHours;

  /// Client intent ID (FR-003); a retry reuses this value
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  LibraryReservationPolicyPublishDto._();

  factory LibraryReservationPolicyPublishDto([
    void updates(LibraryReservationPolicyPublishDtoBuilder b),
  ]) = _$LibraryReservationPolicyPublishDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LibraryReservationPolicyPublishDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LibraryReservationPolicyPublishDto> get serializer =>
      _$LibraryReservationPolicyPublishDtoSerializer();
}

class _$LibraryReservationPolicyPublishDtoSerializer
    implements PrimitiveSerializer<LibraryReservationPolicyPublishDto> {
  @override
  final Iterable<Type> types = const [
    LibraryReservationPolicyPublishDto,
    _$LibraryReservationPolicyPublishDto,
  ];

  @override
  final String wireName = r'LibraryReservationPolicyPublishDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LibraryReservationPolicyPublishDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'hold_hours';
    yield serializers.serialize(
      object.holdHours,
      specifiedType: const FullType(num),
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
    LibraryReservationPolicyPublishDto object, {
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
    required LibraryReservationPolicyPublishDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
          break;
        case r'hold_hours':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.holdHours = valueDes;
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LibraryReservationPolicyPublishDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LibraryReservationPolicyPublishDtoBuilder();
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
