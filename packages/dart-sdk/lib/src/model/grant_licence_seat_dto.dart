//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'grant_licence_seat_dto.g.dart';

/// GrantLicenceSeatDto
///
/// Properties:
/// * [holderId] - User holding the seat
/// * [intentId] - Client intent ID (FR-003); a retry reuses this value
@BuiltValue()
abstract class GrantLicenceSeatDto
    implements Built<GrantLicenceSeatDto, GrantLicenceSeatDtoBuilder> {
  /// User holding the seat
  @BuiltValueField(wireName: r'holder_id')
  String get holderId;

  /// Client intent ID (FR-003); a retry reuses this value
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  GrantLicenceSeatDto._();

  factory GrantLicenceSeatDto([void updates(GrantLicenceSeatDtoBuilder b)]) =
      _$GrantLicenceSeatDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(GrantLicenceSeatDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<GrantLicenceSeatDto> get serializer =>
      _$GrantLicenceSeatDtoSerializer();
}

class _$GrantLicenceSeatDtoSerializer
    implements PrimitiveSerializer<GrantLicenceSeatDto> {
  @override
  final Iterable<Type> types = const [
    GrantLicenceSeatDto,
    _$GrantLicenceSeatDto,
  ];

  @override
  final String wireName = r'GrantLicenceSeatDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    GrantLicenceSeatDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'holder_id';
    yield serializers.serialize(
      object.holderId,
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
    GrantLicenceSeatDto object, {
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
    required GrantLicenceSeatDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'holder_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.holderId = valueDes;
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
  GrantLicenceSeatDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = GrantLicenceSeatDtoBuilder();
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
