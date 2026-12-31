//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'fee_policy_version_read_response_dto_term_choices_inner.g.dart';

/// FeePolicyVersionReadResponseDtoTermChoicesInner
///
/// Properties:
/// * [id]
/// * [name]
@BuiltValue()
abstract class FeePolicyVersionReadResponseDtoTermChoicesInner
    implements
        Built<FeePolicyVersionReadResponseDtoTermChoicesInner,
            FeePolicyVersionReadResponseDtoTermChoicesInnerBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'name')
  String get name;

  FeePolicyVersionReadResponseDtoTermChoicesInner._();

  factory FeePolicyVersionReadResponseDtoTermChoicesInner(
          [void updates(
              FeePolicyVersionReadResponseDtoTermChoicesInnerBuilder b)]) =
      _$FeePolicyVersionReadResponseDtoTermChoicesInner;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
          FeePolicyVersionReadResponseDtoTermChoicesInnerBuilder b) =>
      b;

  @BuiltValueSerializer(custom: true)
  static Serializer<FeePolicyVersionReadResponseDtoTermChoicesInner>
      get serializer =>
          _$FeePolicyVersionReadResponseDtoTermChoicesInnerSerializer();
}

class _$FeePolicyVersionReadResponseDtoTermChoicesInnerSerializer
    implements
        PrimitiveSerializer<FeePolicyVersionReadResponseDtoTermChoicesInner> {
  @override
  final Iterable<Type> types = const [
    FeePolicyVersionReadResponseDtoTermChoicesInner,
    _$FeePolicyVersionReadResponseDtoTermChoicesInner
  ];

  @override
  final String wireName = r'FeePolicyVersionReadResponseDtoTermChoicesInner';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    FeePolicyVersionReadResponseDtoTermChoicesInner object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'name';
    yield serializers.serialize(
      object.name,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    FeePolicyVersionReadResponseDtoTermChoicesInner object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object,
            specifiedType: specifiedType)
        .toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required FeePolicyVersionReadResponseDtoTermChoicesInnerBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.id = valueDes;
          break;
        case r'name':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.name = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  FeePolicyVersionReadResponseDtoTermChoicesInner deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = FeePolicyVersionReadResponseDtoTermChoicesInnerBuilder();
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
