//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_material_transition_dto.g.dart';

/// LmsMaterialTransitionDto
///
/// Properties:
/// * [baseVersion] - Version the caller last saw (compare-and-set). A stale value answers 409.
/// * [intentId] - Client intent id: a retry with the same id returns the original outcome.
/// * [reason]
@BuiltValue()
abstract class LmsMaterialTransitionDto
    implements
        Built<LmsMaterialTransitionDto, LmsMaterialTransitionDtoBuilder> {
  /// Version the caller last saw (compare-and-set). A stale value answers 409.
  @BuiltValueField(wireName: r'base_version')
  num get baseVersion;

  /// Client intent id: a retry with the same id returns the original outcome.
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'reason')
  String? get reason;

  LmsMaterialTransitionDto._();

  factory LmsMaterialTransitionDto([
    void updates(LmsMaterialTransitionDtoBuilder b),
  ]) = _$LmsMaterialTransitionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsMaterialTransitionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsMaterialTransitionDto> get serializer =>
      _$LmsMaterialTransitionDtoSerializer();
}

class _$LmsMaterialTransitionDtoSerializer
    implements PrimitiveSerializer<LmsMaterialTransitionDto> {
  @override
  final Iterable<Type> types = const [
    LmsMaterialTransitionDto,
    _$LmsMaterialTransitionDto,
  ];

  @override
  final String wireName = r'LmsMaterialTransitionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsMaterialTransitionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'base_version';
    yield serializers.serialize(
      object.baseVersion,
      specifiedType: const FullType(num),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    if (object.reason != null) {
      yield r'reason';
      yield serializers.serialize(
        object.reason,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsMaterialTransitionDto object, {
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
    required LmsMaterialTransitionDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'base_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.baseVersion = valueDes;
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
        case r'reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reason = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LmsMaterialTransitionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsMaterialTransitionDtoBuilder();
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
