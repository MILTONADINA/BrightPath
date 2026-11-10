//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'complete_recovery_dto.g.dart';

/// CompleteRecoveryDto
///
/// Properties:
/// * [tokenHash]
/// * [password]
@BuiltValue()
abstract class CompleteRecoveryDto
    implements Built<CompleteRecoveryDto, CompleteRecoveryDtoBuilder> {
  @BuiltValueField(wireName: r'tokenHash')
  String get tokenHash;

  @BuiltValueField(wireName: r'password')
  String get password;

  CompleteRecoveryDto._();

  factory CompleteRecoveryDto([void updates(CompleteRecoveryDtoBuilder b)]) =
      _$CompleteRecoveryDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CompleteRecoveryDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CompleteRecoveryDto> get serializer =>
      _$CompleteRecoveryDtoSerializer();
}

class _$CompleteRecoveryDtoSerializer
    implements PrimitiveSerializer<CompleteRecoveryDto> {
  @override
  final Iterable<Type> types = const [
    CompleteRecoveryDto,
    _$CompleteRecoveryDto,
  ];

  @override
  final String wireName = r'CompleteRecoveryDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CompleteRecoveryDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'tokenHash';
    yield serializers.serialize(
      object.tokenHash,
      specifiedType: const FullType(String),
    );
    yield r'password';
    yield serializers.serialize(
      object.password,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CompleteRecoveryDto object, {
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
    required CompleteRecoveryDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'tokenHash':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.tokenHash = valueDes;
          break;
        case r'password':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.password = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CompleteRecoveryDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CompleteRecoveryDtoBuilder();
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
