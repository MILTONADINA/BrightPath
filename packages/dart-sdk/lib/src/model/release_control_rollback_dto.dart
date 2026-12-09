//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'release_control_rollback_dto.g.dart';

/// ReleaseControlRollbackDto
///
/// Properties:
/// * [intentId]
/// * [manifestId] - An admitted manifest id.
/// * [expectedPriorGeneration] - Generation the caller saw (compare-and-swap).
@BuiltValue()
abstract class ReleaseControlRollbackDto
    implements
        Built<ReleaseControlRollbackDto, ReleaseControlRollbackDtoBuilder> {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// An admitted manifest id.
  @BuiltValueField(wireName: r'manifest_id')
  String get manifestId;

  /// Generation the caller saw (compare-and-swap).
  @BuiltValueField(wireName: r'expected_prior_generation')
  num get expectedPriorGeneration;

  ReleaseControlRollbackDto._();

  factory ReleaseControlRollbackDto([
    void updates(ReleaseControlRollbackDtoBuilder b),
  ]) = _$ReleaseControlRollbackDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ReleaseControlRollbackDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ReleaseControlRollbackDto> get serializer =>
      _$ReleaseControlRollbackDtoSerializer();
}

class _$ReleaseControlRollbackDtoSerializer
    implements PrimitiveSerializer<ReleaseControlRollbackDto> {
  @override
  final Iterable<Type> types = const [
    ReleaseControlRollbackDto,
    _$ReleaseControlRollbackDto,
  ];

  @override
  final String wireName = r'ReleaseControlRollbackDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ReleaseControlRollbackDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'manifest_id';
    yield serializers.serialize(
      object.manifestId,
      specifiedType: const FullType(String),
    );
    yield r'expected_prior_generation';
    yield serializers.serialize(
      object.expectedPriorGeneration,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ReleaseControlRollbackDto object, {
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
    required ReleaseControlRollbackDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'manifest_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.manifestId = valueDes;
          break;
        case r'expected_prior_generation':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.expectedPriorGeneration = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ReleaseControlRollbackDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ReleaseControlRollbackDtoBuilder();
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
