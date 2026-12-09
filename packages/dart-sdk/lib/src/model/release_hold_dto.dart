//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'release_hold_dto.g.dart';

/// ReleaseHoldDto
///
/// Properties:
/// * [authorityRef]
@BuiltValue()
abstract class ReleaseHoldDto
    implements Built<ReleaseHoldDto, ReleaseHoldDtoBuilder> {
  @BuiltValueField(wireName: r'authority_ref')
  String get authorityRef;

  ReleaseHoldDto._();

  factory ReleaseHoldDto([void updates(ReleaseHoldDtoBuilder b)]) =
      _$ReleaseHoldDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ReleaseHoldDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ReleaseHoldDto> get serializer =>
      _$ReleaseHoldDtoSerializer();
}

class _$ReleaseHoldDtoSerializer
    implements PrimitiveSerializer<ReleaseHoldDto> {
  @override
  final Iterable<Type> types = const [ReleaseHoldDto, _$ReleaseHoldDto];

  @override
  final String wireName = r'ReleaseHoldDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ReleaseHoldDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'authority_ref';
    yield serializers.serialize(
      object.authorityRef,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ReleaseHoldDto object, {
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
    required ReleaseHoldDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'authority_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.authorityRef = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ReleaseHoldDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ReleaseHoldDtoBuilder();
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
