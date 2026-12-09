//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/comm_moderation_step_response_dto.dart';
import 'package:brightpath_api/src/model/comm_moderation_restriction_item_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'comm_moderation_restriction_response_dto.g.dart';

/// CommModerationRestrictionResponseDto
///
/// Properties:
/// * [step]
/// * [restriction]
@BuiltValue()
abstract class CommModerationRestrictionResponseDto
    implements
        Built<
          CommModerationRestrictionResponseDto,
          CommModerationRestrictionResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'step')
  CommModerationStepResponseDto get step;

  @BuiltValueField(wireName: r'restriction')
  CommModerationRestrictionItemDto get restriction;

  CommModerationRestrictionResponseDto._();

  factory CommModerationRestrictionResponseDto([
    void updates(CommModerationRestrictionResponseDtoBuilder b),
  ]) = _$CommModerationRestrictionResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CommModerationRestrictionResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CommModerationRestrictionResponseDto> get serializer =>
      _$CommModerationRestrictionResponseDtoSerializer();
}

class _$CommModerationRestrictionResponseDtoSerializer
    implements PrimitiveSerializer<CommModerationRestrictionResponseDto> {
  @override
  final Iterable<Type> types = const [
    CommModerationRestrictionResponseDto,
    _$CommModerationRestrictionResponseDto,
  ];

  @override
  final String wireName = r'CommModerationRestrictionResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CommModerationRestrictionResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'step';
    yield serializers.serialize(
      object.step,
      specifiedType: const FullType(CommModerationStepResponseDto),
    );
    yield r'restriction';
    yield serializers.serialize(
      object.restriction,
      specifiedType: const FullType(CommModerationRestrictionItemDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CommModerationRestrictionResponseDto object, {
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
    required CommModerationRestrictionResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'step':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      CommModerationStepResponseDto,
                    ),
                  )
                  as CommModerationStepResponseDto;
          result.step.replace(valueDes);
          break;
        case r'restriction':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      CommModerationRestrictionItemDto,
                    ),
                  )
                  as CommModerationRestrictionItemDto;
          result.restriction.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CommModerationRestrictionResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CommModerationRestrictionResponseDtoBuilder();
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
