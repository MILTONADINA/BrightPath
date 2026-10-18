//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'bff_csrf_response_dto.g.dart';

/// BffCsrfResponseDto
///
/// Properties:
/// * [csrfToken]
@BuiltValue()
abstract class BffCsrfResponseDto
    implements Built<BffCsrfResponseDto, BffCsrfResponseDtoBuilder> {
  @BuiltValueField(wireName: r'csrfToken')
  String get csrfToken;

  BffCsrfResponseDto._();

  factory BffCsrfResponseDto([void updates(BffCsrfResponseDtoBuilder b)]) =
      _$BffCsrfResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(BffCsrfResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<BffCsrfResponseDto> get serializer =>
      _$BffCsrfResponseDtoSerializer();
}

class _$BffCsrfResponseDtoSerializer
    implements PrimitiveSerializer<BffCsrfResponseDto> {
  @override
  final Iterable<Type> types = const [BffCsrfResponseDto, _$BffCsrfResponseDto];

  @override
  final String wireName = r'BffCsrfResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    BffCsrfResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'csrfToken';
    yield serializers.serialize(
      object.csrfToken,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    BffCsrfResponseDto object, {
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
    required BffCsrfResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'csrfToken':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.csrfToken = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  BffCsrfResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = BffCsrfResponseDtoBuilder();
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
