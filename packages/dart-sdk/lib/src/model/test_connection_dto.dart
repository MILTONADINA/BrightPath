//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'test_connection_dto.g.dart';

/// TestConnectionDto
///
/// Properties:
/// * [provider] - Integration provider to test
/// * [credentials] - Optional credentials to test against (if not yet saved)
@BuiltValue()
abstract class TestConnectionDto
    implements Built<TestConnectionDto, TestConnectionDtoBuilder> {
  /// Integration provider to test
  @BuiltValueField(wireName: r'provider')
  String get provider;

  /// Optional credentials to test against (if not yet saved)
  @BuiltValueField(wireName: r'credentials')
  JsonObject? get credentials;

  TestConnectionDto._();

  factory TestConnectionDto([void updates(TestConnectionDtoBuilder b)]) =
      _$TestConnectionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TestConnectionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TestConnectionDto> get serializer =>
      _$TestConnectionDtoSerializer();
}

class _$TestConnectionDtoSerializer
    implements PrimitiveSerializer<TestConnectionDto> {
  @override
  final Iterable<Type> types = const [TestConnectionDto, _$TestConnectionDto];

  @override
  final String wireName = r'TestConnectionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TestConnectionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'provider';
    yield serializers.serialize(
      object.provider,
      specifiedType: const FullType(String),
    );
    if (object.credentials != null) {
      yield r'credentials';
      yield serializers.serialize(
        object.credentials,
        specifiedType: const FullType(JsonObject),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    TestConnectionDto object, {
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
    required TestConnectionDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'provider':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.provider = valueDes;
          break;
        case r'credentials':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(JsonObject),
                  )
                  as JsonObject;
          result.credentials = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TestConnectionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TestConnectionDtoBuilder();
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
