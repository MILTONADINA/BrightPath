//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'locale_policy_level_input_dto.g.dart';

/// LocalePolicyLevelInputDto
///
/// Properties:
/// * [code]
/// * [name] - Any script; never truncated
/// * [ordinal]
@BuiltValue()
abstract class LocalePolicyLevelInputDto
    implements
        Built<LocalePolicyLevelInputDto, LocalePolicyLevelInputDtoBuilder> {
  @BuiltValueField(wireName: r'code')
  String get code;

  /// Any script; never truncated
  @BuiltValueField(wireName: r'name')
  String get name;

  @BuiltValueField(wireName: r'ordinal')
  num get ordinal;

  LocalePolicyLevelInputDto._();

  factory LocalePolicyLevelInputDto([
    void updates(LocalePolicyLevelInputDtoBuilder b),
  ]) = _$LocalePolicyLevelInputDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LocalePolicyLevelInputDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LocalePolicyLevelInputDto> get serializer =>
      _$LocalePolicyLevelInputDtoSerializer();
}

class _$LocalePolicyLevelInputDtoSerializer
    implements PrimitiveSerializer<LocalePolicyLevelInputDto> {
  @override
  final Iterable<Type> types = const [
    LocalePolicyLevelInputDto,
    _$LocalePolicyLevelInputDto,
  ];

  @override
  final String wireName = r'LocalePolicyLevelInputDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LocalePolicyLevelInputDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'code';
    yield serializers.serialize(
      object.code,
      specifiedType: const FullType(String),
    );
    yield r'name';
    yield serializers.serialize(
      object.name,
      specifiedType: const FullType(String),
    );
    yield r'ordinal';
    yield serializers.serialize(
      object.ordinal,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LocalePolicyLevelInputDto object, {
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
    required LocalePolicyLevelInputDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'code':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.code = valueDes;
          break;
        case r'name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.name = valueDes;
          break;
        case r'ordinal':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.ordinal = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LocalePolicyLevelInputDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LocalePolicyLevelInputDtoBuilder();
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
